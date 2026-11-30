import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildCatalog, parseDiagram, parseLessonBlocks, practiceProblemFromRow, questionFromRow, type ContentRows } from '../../models';

test('lesson blocks: unknown or malformed blocks are skipped, not fatal', () => {
  const blocks = parseLessonBlocks([
    { type: 'heading', text: 'Hi' },
    { type: 'video', url: 'x' }, // a block type from a future app version
    { type: 'bullets', items: ['a', 2] }, // bad item
    { type: 'callout', tone: 'shout', text: 'x' }, // unknown tone
    { type: 'tradeoffs', pros: ['p'], cons: ['c'] },
    null,
  ]);
  assert.deepEqual(blocks, [
    { type: 'heading', text: 'Hi' },
    { type: 'tradeoffs', pros: ['p'], cons: ['c'] },
  ]);
  assert.deepEqual(parseLessonBlocks('not an array'), []);
});

test('diagrams: bad nodes and edges pointing at them are dropped', () => {
  const d = parseDiagram({
    version: 1,
    nodes: [
      { id: 'a', kind: 'client', label: 'A', x: 0, y: 0 },
      { id: 'b', kind: 'spaceship', label: 'B', x: 0, y: 0 },
      { id: 'c', kind: 'cache', x: '1', y: 0 },
    ],
    edges: [{ id: 'e1', from: 'a', to: 'b' }],
  });
  assert.deepEqual(d, { version: 1, nodes: [{ id: 'a', kind: 'client', label: 'A', x: 0, y: 0 }], edges: [] });
  assert.equal(parseDiagram(null), null);
  assert.equal(parseDiagram({ nodes: [] }), null);
});

test('question rows map to camelCase objects', () => {
  assert.deepEqual(
    questionFromRow({
      id: 'q1', lesson_id: 'caching', position: 0, prompt: 'P?', options: ['a', 'b'],
      answer_index: 1, explanation: 'E', difficulty: 7,
    }),
    { id: 'q1', lessonId: 'caching', prompt: 'P?', options: ['a', 'b'], answerIndex: 1, explanation: 'E', difficulty: 1 },
  );
});

test('practice problem rows: bad rubric items dropped, bad reference becomes empty', () => {
  const p = practiceProblemFromRow({
    id: 'p1', concept_id: 'caching', position: 0, prompt: 'Design', hints: ['h'],
    rubric: [{ id: 'r1', text: 'ok' }, { id: 2 }], reference: 'oops', reference_notes: 'n',
  });
  assert.deepEqual(p.rubric, [{ id: 'r1', text: 'ok' }]);
  assert.deepEqual(p.reference, { version: 1, nodes: [], edges: [] });
});

test('buildCatalog orders by position and groups children under the right parent', () => {
  const rows: ContentRows = {
    concepts: [
      { id: 'b', title: 'B', summary: '', position: 20, status: 'published' },
      { id: 'a', title: 'A', summary: '', position: 10, status: 'published' },
    ],
    prerequisites: [{ concept_id: 'b', prerequisite_id: 'a' }],
    lessons: [
      { id: 'a-2', concept_id: 'a', position: 2, title: 'Second', minutes: 3, blocks: [] },
      { id: 'a-1', concept_id: 'a', position: 1, title: 'First', minutes: 3, blocks: [] },
    ],
    questions: [
      { id: 'q2', lesson_id: 'a-1', position: 2, prompt: 'two', options: ['x', 'y'], answer_index: 0, explanation: '', difficulty: 1 },
      { id: 'q1', lesson_id: 'a-1', position: 1, prompt: 'one', options: ['x', 'y'], answer_index: 0, explanation: '', difficulty: 1 },
    ],
    problems: [],
  };
  const cat = buildCatalog(rows);
  assert.deepEqual(cat.concepts.map((c) => c.id), ['a', 'b']);
  assert.equal(cat.concepts[0].lesson!.title, 'First'); // first lesson by position
  assert.deepEqual(cat.concepts[0].lesson!.questions.map((q) => q.prompt), ['one', 'two']);
  assert.deepEqual(cat.concepts[1].prerequisites, ['a']);
  assert.equal(cat.concepts[1].lesson, null);
});
