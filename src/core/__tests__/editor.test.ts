import { test } from 'node:test';
import assert from 'node:assert/strict';

import { validateDiagram } from '../content/validate';
import {
  MAX_SCALE,
  MIN_SCALE,
  NODE_H,
  NODE_W,
  addNode,
  boxExit,
  bringToFront,
  connect,
  edgeSegment,
  fitToScreen,
  moveNode,
  nodeAt,
  panBy,
  removeNode,
  renameNode,
  screenToWorld,
  worldToScreen,
  zoomAt,
  type Camera,
} from '../diagram/editor';
import { emptyDiagram, type DiagramDoc } from '../../models';

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);

function twoNodes(): DiagramDoc {
  let doc = emptyDiagram();
  doc = addNode(doc, 'client', { x: 100, y: 100 }).doc; // n1
  doc = addNode(doc, 'service', { x: 400, y: 100 }).doc; // n2
  return doc;
}

test('screen and world coordinates round-trip', () => {
  const cam: Camera = { x: 30, y: -12, scale: 1.7 };
  const p = { x: 123, y: 456 };
  const back = screenToWorld(cam, worldToScreen(cam, p));
  close(back.x, p.x);
  close(back.y, p.y);
});

test('panning moves the camera by the finger distance', () => {
  assert.deepEqual(panBy({ x: 10, y: 20, scale: 2 }, 5, -5), { x: 15, y: 15, scale: 2 });
});

test('zoom keeps the point under the fingers fixed', () => {
  const cam: Camera = { x: 40, y: 10, scale: 1 };
  const focal = { x: 200, y: 150 };
  const before = screenToWorld(cam, focal);
  const zoomed = zoomAt(cam, 2, focal);
  assert.equal(zoomed.scale, 2);
  const after = screenToWorld(zoomed, focal);
  close(after.x, before.x);
  close(after.y, before.y);
});

test('zoom is clamped', () => {
  assert.equal(zoomAt({ x: 0, y: 0, scale: 1 }, 100, { x: 0, y: 0 }).scale, MAX_SCALE);
  assert.equal(zoomAt({ x: 0, y: 0, scale: 1 }, 0.001, { x: 0, y: 0 }).scale, MIN_SCALE);
});

test('addNode centers the node and gives unique ids', () => {
  const doc = twoNodes();
  assert.deepEqual(
    doc.nodes.map((n) => [n.id, n.kind, n.label, n.x, n.y]),
    [
      ['n1', 'client', 'Client', 100 - NODE_W / 2, 100 - NODE_H / 2],
      ['n2', 'service', 'Service', 400 - NODE_W / 2, 100 - NODE_H / 2],
    ],
  );
  const third = addNode(removeNode(doc, 'n1'), 'cache', { x: 0, y: 0 });
  assert.equal(third.id, 'n1'); // reuses the freed id, never collides
});

test('nodeAt finds the topmost node and misses empty space', () => {
  let doc = twoNodes();
  doc = addNode(doc, 'cache', { x: 110, y: 110 }).doc; // n3 overlaps n1, drawn on top
  assert.equal(nodeAt(doc, { x: 105, y: 105 })?.id, 'n3');
  assert.equal(nodeAt(doc, { x: 1000, y: 1000 }), null);
  assert.equal(nodeAt(bringToFront(doc, 'n1'), { x: 105, y: 105 })?.id, 'n1');
});

test('moveNode moves one node and leaves the input untouched', () => {
  const doc = twoNodes();
  const moved = moveNode(doc, 'n1', { x: 7.4, y: 8.6 });
  assert.deepEqual([moved.nodes[0].x, moved.nodes[0].y], [7, 9]);
  assert.notEqual(doc.nodes[0].x, 7);
  assert.equal(moveNode(doc, 'ghost', { x: 0, y: 0 }), doc);
});

test('connect adds an edge and refuses bad ones', () => {
  const doc = twoNodes();
  const r = connect(doc, 'n1', 'n2');
  assert.ok(r.ok);
  assert.deepEqual(r.doc.edges, [{ id: 'e1', from: 'n1', to: 'n2' }]);
  assert.deepEqual(connect(r.doc, 'n1', 'n2'), { ok: false, reason: 'duplicate' });
  assert.deepEqual(connect(doc, 'n1', 'n1'), { ok: false, reason: 'same-node' });
  assert.deepEqual(connect(doc, 'n1', 'ghost'), { ok: false, reason: 'missing-node' });
  assert.ok(connect(r.doc, 'n2', 'n1').ok); // the reverse direction is a different edge
});

test('removeNode also removes its edges', () => {
  const r = connect(twoNodes(), 'n1', 'n2');
  assert.ok(r.ok);
  const doc = removeNode(r.doc, 'n2');
  assert.deepEqual(doc.nodes.map((n) => n.id), ['n1']);
  assert.deepEqual(doc.edges, []);
  assert.deepEqual(validateDiagram(doc), []);
});

test('edges start and end on the box borders, not the centers', () => {
  const r = connect(twoNodes(), 'n1', 'n2');
  assert.ok(r.ok);
  const seg = edgeSegment(r.doc, r.doc.edges[0])!;
  // Side by side horizontally: leaves n1's right edge, enters n2's left edge.
  assert.deepEqual(seg.from, { x: 100 + NODE_W / 2, y: 100 });
  assert.deepEqual(seg.to, { x: 400 - NODE_W / 2, y: 100 });
});

test('boxExit hits the top edge for a point straight above', () => {
  const n = { id: 'a', kind: 'client' as const, label: '', x: 0, y: 0 };
  assert.deepEqual(boxExit(n, { x: NODE_W / 2, y: -500 }), { x: NODE_W / 2, y: 0 });
});

test('edits keep the diagram valid', () => {
  let doc = emptyDiagram();
  for (let i = 0; i < 30; i++) doc = addNode(doc, 'service', { x: i * 50, y: (i % 5) * 80 }).doc;
  for (let i = 1; i < 30; i++) {
    const r = connect(doc, `n${i}`, `n${i + 1}`);
    if (r.ok) doc = r.doc;
  }
  assert.equal(doc.nodes.length, 30);
  assert.equal(doc.edges.length, 29);
  assert.deepEqual(validateDiagram(doc), []);
});

test('fitToScreen puts every node on screen', () => {
  const doc = twoNodes();
  const size = { width: 390, height: 600 };
  const cam = fitToScreen(doc, size);
  for (const n of doc.nodes) {
    const tl = worldToScreen(cam, { x: n.x, y: n.y });
    const br = worldToScreen(cam, { x: n.x + NODE_W, y: n.y + NODE_H });
    assert.ok(tl.x >= 0 && tl.y >= 0 && br.x <= size.width && br.y <= size.height, `node ${n.id} on screen`);
  }
  assert.deepEqual(fitToScreen(emptyDiagram(), size), { x: 0, y: 0, scale: 1 });
});

test('renameNode tidies, caps and falls back to the default name', () => {
  const doc = twoNodes();
  assert.equal(renameNode(doc, 'n1', '  Mobile   app ').nodes[0].label, 'Mobile app');
  assert.equal(renameNode(doc, 'n2', 'x'.repeat(50)).nodes[1].label.length, 30);
  assert.equal(renameNode(renameNode(doc, 'n2', 'API'), 'n2', '   ').nodes[1].label, 'Service');
  assert.equal(renameNode(doc, 'ghost', 'x'), doc);
  assert.equal(renameNode(doc, 'n1', 'Client'), doc); // unchanged label returns the same doc
  assert.equal(doc.nodes[0].label, 'Client'); // input not mutated
});
