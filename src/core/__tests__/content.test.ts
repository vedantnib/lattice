import { test } from 'node:test';
import assert from 'node:assert/strict';

import { catalog } from '../../../content';
import type { Catalog, Concept } from '../content/types';
import { findCycle, validateCatalog } from '../content/validate';
import { canOpen, conceptStatuses, learningOrder } from '../progress/unlock';

const stub = (id: string, prerequisites: string[] = [], status: Concept['status'] = 'published'): Concept => ({
  id,
  title: id,
  prerequisites,
  status,
  lesson: {
    title: id,
    summary: '',
    minutes: 1,
    blocks: [{ type: 'paragraph', text: 'x' }],
    check: { prompt: '?', options: ['a', 'b'], answerIndex: 0, explanation: '' },
  },
  problems: [
    {
      id: `${id}-p`,
      prompt: '',
      hints: [],
      rubric: [{ id: 'r', text: 'r' }],
      reference: { version: 1, nodes: [], edges: [] },
      referenceNotes: '',
    },
  ],
});

test('the real catalog is valid', () => {
  assert.deepEqual(validateCatalog(catalog), []);
});

test('detects unknown prerequisites, duplicates and bad answers', () => {
  const bad = stub('a', ['missing']);
  bad.lesson.check.answerIndex = 5;
  const errors = validateCatalog({ concepts: [bad, stub('a')] }).map((e) => e.message);
  assert.ok(errors.includes('duplicate concept id "a"'));
  assert.ok(errors.includes('unknown prerequisite "missing"'));
  assert.ok(errors.some((m) => m.includes('answerIndex 5')));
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
  });
  assert.deepEqual(states(['caching']), {
    caching: 'completed',
    'load-balancing': 'unlocked',
    cdn: 'unlocked',
    'replication-sharding': 'unlocked',
    'message-queues': 'locked',
  });
  assert.equal(states(['load-balancing'])['message-queues'], 'unlocked');
});

test('all five MVP concepts are published with a practice problem', () => {
  assert.equal(catalog.concepts.length, 5);
  for (const c of catalog.concepts) {
    assert.equal(c.status, 'published', `${c.id} is published`);
    assert.ok(c.problems.length >= 1, `${c.id} has a practice problem`);
    assert.ok(c.problems.every((p) => p.reference.nodes.length >= 3), `${c.id} reference designs aren't empty`);
  }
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
