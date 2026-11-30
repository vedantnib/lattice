import { test } from 'node:test';
import assert from 'node:assert/strict';

import { checkedIdsToSave, readyToCompare, scoreRubric } from '../practice/rubric';

const rubric = [
  { id: 'lb', text: 'Load balancer' },
  { id: 'cache', text: 'Cache' },
  { id: 'aside', text: 'Cache-aside' },
  { id: 'ttl', text: 'Expiry' },
];

test('full marks', () => {
  const s = scoreRubric(rubric, new Set(['lb', 'cache', 'aside', 'ttl']));
  assert.deepEqual([s.covered, s.total, s.missing.length], [4, 4, 0]);
  assert.match(s.verdict, /covered everything/);
});

test('partial credit lists what was missed', () => {
  const s = scoreRubric(rubric, new Set(['lb', 'cache']));
  assert.equal(s.covered, 2);
  assert.deepEqual(s.missing.map((m) => m.id), ['aside', 'ttl']);
  assert.match(s.verdict, /2 of 4/);
});

test('low score suggests re-reading', () => {
  assert.match(scoreRubric(rubric, new Set(['lb'])).verdict, /re-reading/);
  assert.match(scoreRubric(rubric, new Set()).verdict, /0 of 4/);
});

test('unknown ids are ignored when scoring and saving', () => {
  const checked = new Set(['lb', 'removed-item']);
  assert.equal(scoreRubric(rubric, checked).covered, 1);
  assert.deepEqual(checkedIdsToSave(rubric, checked), ['lb']);
});

test('a design needs two components and an arrow before comparing', () => {
  const node = (id: string) => ({ id, kind: 'service' as const, label: id, x: 0, y: 0 });
  assert.equal(readyToCompare({ version: 1, nodes: [node('a')], edges: [] }).ok, false);
  assert.match(readyToCompare({ version: 1, nodes: [node('a'), node('b')], edges: [] }).reason!, /arrow/);
  assert.equal(readyToCompare({ version: 1, nodes: [node('a'), node('b')], edges: [{ id: 'e', from: 'a', to: 'b' }] }).ok, true);
});
