import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildCatalog, type Catalog, type Concept, type ContentRows } from '../../models';
import { findCycle, validateCatalog } from '../content/validate';
import { canOpen, conceptStatuses, learningOrder } from '../progress/unlock';
import rowsJson from './fixtures/content-rows.json';

// Exactly what the app receives from Supabase as a signed-out user, exported from a Postgres
// with all migrations applied (5 seeded concepts plus one extra draft, "rate-limiting").
const rows = rowsJson as unknown as ContentRows;
const catalog = buildCatalog(rows);

const stub = (id: string, prerequisites: string[] = [], status: Concept['status'] = 'published'): Concept => ({
  id,
  title: id,
  summary: '',
  position: 0,
  prerequisites,
  status,
  lesson: {
    id,
    conceptId: id,
    title: id,
    minutes: 1,
    blocks: [{ type: 'paragraph', text: 'x' }],
    questions: [{ id: `${id}-q`, lessonId: id, prompt: '?', options: ['a', 'b'], answerIndex: 0, explanation: '', difficulty: 1 }],
  },
  problems: [
    {
      id: `${id}-p`,
      conceptId: id,
      prompt: '',
      hints: [],
      rubric: [{ id: 'r', text: 'r' }],
      reference: { version: 1, nodes: [], edges: [] },
      referenceNotes: '',
    },
  ],
});

test('the catalog loaded from the database is valid', () => {
  assert.deepEqual(validateCatalog(catalog), []);
});

test('rows become concepts in map order, with lessons, question banks and problems', () => {
  assert.deepEqual(
    catalog.concepts.map((c) => c.id),
    ['caching', 'load-balancing', 'cdn', 'replication-sharding', 'message-queues', 'rate-limiting'],
  );
  for (const c of catalog.concepts.filter((c) => c.status === 'published')) {
    assert.ok(c.summary.length > 0, `${c.id} has a summary`);
    assert.ok(c.lesson && c.lesson.blocks.length > 3, `${c.id} has a lesson`);
    assert.equal(c.lesson!.questions.length, 3, `${c.id} has a 3-question bank`);
    assert.ok(c.problems.length >= 1 && c.problems[0].reference.nodes.length >= 3, `${c.id} has a practice problem`);
  }
  const caching = catalog.concepts[0];
  assert.deepEqual(caching.lesson!.questions.map((q) => q.lessonId), ['caching', 'caching', 'caching']);
  assert.ok(caching.lesson!.blocks.some((b) => b.type === 'diagram'));
  assert.deepEqual(catalog.concepts.find((c) => c.id === 'cdn')!.prerequisites, ['caching']);
});

test('a draft concept with an unpublished lesson loads as coming soon', () => {
  const draft = catalog.concepts.find((c) => c.id === 'rate-limiting')!;
  assert.equal(draft.status, 'draft');
  assert.equal(draft.lesson, null);
  assert.equal(conceptStatuses(catalog, new Set()).find((s) => s.id === 'rate-limiting')!.state, 'coming_soon');
});

test('detects unknown prerequisites, duplicates and bad answers', () => {
  const bad = stub('a', ['missing']);
  bad.lesson!.questions[0].answerIndex = 5;
  const errors = validateCatalog({ concepts: [bad, stub('a')] }).map((e) => e.message);
  assert.ok(errors.includes('duplicate concept id "a"'));
  assert.ok(errors.includes('unknown prerequisite "missing"'));
  assert.ok(errors.some((m) => m.includes('answerIndex 5')));
});

test('flags published concepts without a lesson or questions', () => {
  const noLesson = { ...stub('a'), lesson: null };
  const noQuestions = stub('b');
  noQuestions.lesson!.questions = [];
  const errors = validateCatalog({ concepts: [noLesson, noQuestions] }).map((e) => e.message);
  assert.ok(errors.includes('published concept has no lesson'));
  assert.ok(errors.includes('published concept has no check questions'));
});

test('detects prerequisite cycles', () => {
  const concepts = [stub('a', ['c']), stub('b', ['a']), stub('c', ['b'])];
  assert.ok(findCycle(concepts));
  assert.equal(findCycle([stub('a'), stub('b', ['a'])]), null);
});

test('flags published concepts that depend on drafts', () => {
  const errors = validateCatalog({ concepts: [stub('a', [], 'draft'), stub('b', ['a'])] }).map((e) => e.message);
  assert.ok(errors.includes('published concept depends on draft "a"'));
});

test('flags reference diagrams with dangling edges', () => {
  const c = stub('a');
  c.problems[0].reference = {
    version: 1,
    nodes: [{ id: 'n1', kind: 'client', label: 'C', x: 0, y: 0 }],
    edges: [{ id: 'e1', from: 'n1', to: 'ghost' }],
  };
  const errors = validateCatalog({ concepts: [c] }).map((e) => e.message);
  assert.ok(errors.some((m) => m.includes('unknown node "ghost"')));
});

test('learningOrder puts prerequisites first', () => {
  const cat: Catalog = { concepts: [stub('c', ['b']), stub('a'), stub('b', ['a'])] };
  assert.deepEqual(learningOrder(cat), ['a', 'b', 'c']);
});

test('concepts unlock as prerequisites are completed', () => {
  const states = (done: string[]) =>
    Object.fromEntries(conceptStatuses(catalog, new Set(done)).map((s) => [s.id, s.state]));

  assert.deepEqual(states([]), {
    caching: 'unlocked',
    'load-balancing': 'unlocked',
    cdn: 'locked',
    'replication-sharding': 'locked',
    'message-queues': 'locked',
    'rate-limiting': 'coming_soon',
  });
  assert.equal(states(['caching']).cdn, 'unlocked');
  assert.equal(states(['caching'])['replication-sharding'], 'unlocked');
  assert.equal(states(['load-balancing'])['message-queues'], 'unlocked');
});

test('draft concepts show as coming soon and never unlock', () => {
  const cat: Catalog = { concepts: [stub('a'), stub('b', ['a'], 'draft')] };
  const b = conceptStatuses(cat, new Set(['a'])).find((s) => s.id === 'b')!;
  assert.equal(b.state, 'coming_soon');
  assert.equal(canOpen(b), false);
});

test('locked concepts report what is missing and cannot be opened', () => {
  const cdn = conceptStatuses(catalog, new Set()).find((s) => s.id === 'cdn')!;
  assert.deepEqual(cdn.missing, ['caching']);
  assert.equal(canOpen(cdn), false);
});
