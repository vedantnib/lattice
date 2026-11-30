// Diagram editing logic, with no React or drawing code, so every rule is unit-tested.
// The canvas component only turns gestures into calls to these functions.
//
// Coordinates: nodes live in "world" space (x, y = top-left corner). The camera maps world
// to screen: screen = world * scale + offset.

import type { ComponentKind, DiagramDoc, DiagramEdge, DiagramNode } from '../../models';

export const NODE_W = 128;
export const NODE_H = 48;
export const MIN_SCALE = 0.25;
export const MAX_SCALE = 3;

export interface Point {
  x: number;
  y: number;
}

export interface Camera {
  x: number; // screen offset
  y: number;
  scale: number;
}

export const DEFAULT_LABELS: Record<ComponentKind, string> = {
  client: 'Client',
  load_balancer: 'Load balancer',
  service: 'Service',
  cache: 'Cache',
  database: 'Database',
  queue: 'Queue',
  cdn: 'CDN',
  object_storage: 'Object storage',
};

// ---------- Camera ----------

export const identityCamera = (): Camera => ({ x: 0, y: 0, scale: 1 });

export function screenToWorld(cam: Camera, p: Point): Point {
  return { x: (p.x - cam.x) / cam.scale, y: (p.y - cam.y) / cam.scale };
}

export function worldToScreen(cam: Camera, p: Point): Point {
  return { x: p.x * cam.scale + cam.x, y: p.y * cam.scale + cam.y };
}

export function panBy(cam: Camera, dx: number, dy: number): Camera {
  return { ...cam, x: cam.x + dx, y: cam.y + dy };
}

/** Zooms by `factor` keeping the world point under `focal` (a screen point) fixed. */
export function zoomAt(cam: Camera, factor: number, focal: Point): Camera {
  const scale = clamp(cam.scale * factor, MIN_SCALE, MAX_SCALE);
  const anchor = screenToWorld(cam, focal);
  return { scale, x: focal.x - anchor.x * scale, y: focal.y - anchor.y * scale };
}

/** Camera that fits every node on screen with some padding (identity scale for an empty doc). */
export function fitToScreen(doc: DiagramDoc, size: { width: number; height: number }, padding = 32): Camera {
  if (doc.nodes.length === 0 || size.width <= 0 || size.height <= 0) return identityCamera();
  const minX = Math.min(...doc.nodes.map((n) => n.x));
  const minY = Math.min(...doc.nodes.map((n) => n.y));
  const maxX = Math.max(...doc.nodes.map((n) => n.x + NODE_W));
  const maxY = Math.max(...doc.nodes.map((n) => n.y + NODE_H));
  const scale = clamp(
    Math.min((size.width - 2 * padding) / (maxX - minX), (size.height - 2 * padding) / (maxY - minY), 1),
    MIN_SCALE,
    MAX_SCALE,
  );
  return {
    scale,
    x: (size.width - (maxX - minX) * scale) / 2 - minX * scale,
    y: (size.height - (maxY - minY) * scale) / 2 - minY * scale,
  };
}

// ---------- Queries ----------

/** Topmost node under a world point (later nodes are drawn on top), or null. */
export function nodeAt(doc: DiagramDoc, p: Point): DiagramNode | null {
  for (let i = doc.nodes.length - 1; i >= 0; i--) {
    const n = doc.nodes[i];
    if (p.x >= n.x && p.x <= n.x + NODE_W && p.y >= n.y && p.y <= n.y + NODE_H) return n;
  }
  return null;
}

export const nodeCenter = (n: DiagramNode): Point => ({ x: n.x + NODE_W / 2, y: n.y + NODE_H / 2 });

/** Point where the ray from the node's center toward `toward` leaves the node's box. */
export function boxExit(n: DiagramNode, toward: Point): Point {
  const c = nodeCenter(n);
  const dx = toward.x - c.x;
  const dy = toward.y - c.y;
  if (dx === 0 && dy === 0) return c;
  const t = Math.min(dx === 0 ? Infinity : NODE_W / 2 / Math.abs(dx), dy === 0 ? Infinity : NODE_H / 2 / Math.abs(dy));
  return { x: c.x + dx * t, y: c.y + dy * t };
}

/** Line for an edge, from the edge of one box to the edge of the other (null if a node is missing). */
export function edgeSegment(doc: DiagramDoc, e: DiagramEdge): { from: Point; to: Point } | null {
  const a = doc.nodes.find((n) => n.id === e.from);
  const b = doc.nodes.find((n) => n.id === e.to);
  if (!a || !b) return null;
  return { from: boxExit(a, nodeCenter(b)), to: boxExit(b, nodeCenter(a)) };
}

// ---------- Edits (all return a new doc; the input is never mutated) ----------

export function nextId(prefix: string, taken: Iterable<string>): string {
  const set = new Set(taken);
  let i = 1;
  while (set.has(`${prefix}${i}`)) i++;
  return `${prefix}${i}`;
}

/** Adds a node centered on `center` (world point). */
export function addNode(doc: DiagramDoc, kind: ComponentKind, center: Point, label = DEFAULT_LABELS[kind]) {
  const id = nextId('n', doc.nodes.map((n) => n.id));
  const node: DiagramNode = { id, kind, label, x: Math.round(center.x - NODE_W / 2), y: Math.round(center.y - NODE_H / 2) };
  return { doc: { ...doc, nodes: [...doc.nodes, node] }, id };
}

export function moveNode(doc: DiagramDoc, id: string, topLeft: Point): DiagramDoc {
  if (!doc.nodes.some((n) => n.id === id)) return doc;
  return {
    ...doc,
    nodes: doc.nodes.map((n) => (n.id === id ? { ...n, x: Math.round(topLeft.x), y: Math.round(topLeft.y) } : n)),
  };
}

export const MAX_LABEL_LENGTH = 30;

/**
 * Renames a node. Whitespace is tidied and the label capped at MAX_LABEL_LENGTH; an empty
 * label falls back to the component's default name (e.g. "Cache"), so a box is never blank.
 */
export function renameNode(doc: DiagramDoc, id: string, label: string): DiagramDoc {
  const node = doc.nodes.find((n) => n.id === id);
  if (!node) return doc;
  const clean = label.replace(/\s+/g, ' ').trim().slice(0, MAX_LABEL_LENGTH).trim();
  const next = clean || DEFAULT_LABELS[node.kind];
  if (next === node.label) return doc;
  return { ...doc, nodes: doc.nodes.map((n) => (n.id === id ? { ...n, label: next } : n)) };
}

/** Moves a node to the top of the drawing order (so it renders above the others while dragged). */
export function bringToFront(doc: DiagramDoc, id: string): DiagramDoc {
  const node = doc.nodes.find((n) => n.id === id);
  if (!node || doc.nodes[doc.nodes.length - 1] === node) return doc;
  return { ...doc, nodes: [...doc.nodes.filter((n) => n.id !== id), node] };
}

export type ConnectResult = { ok: true; doc: DiagramDoc } | { ok: false; reason: 'same-node' | 'missing-node' | 'duplicate' };

/** Adds a directed edge. Refuses self-loops, unknown nodes and duplicates. */
export function connect(doc: DiagramDoc, from: string, to: string): ConnectResult {
  if (from === to) return { ok: false, reason: 'same-node' };
  const ids = new Set(doc.nodes.map((n) => n.id));
  if (!ids.has(from) || !ids.has(to)) return { ok: false, reason: 'missing-node' };
  if (doc.edges.some((e) => e.from === from && e.to === to)) return { ok: false, reason: 'duplicate' };
  const id = nextId('e', doc.edges.map((e) => e.id));
  return { ok: true, doc: { ...doc, edges: [...doc.edges, { id, from, to }] } };
}

/** Removes a node and every edge touching it. */
export function removeNode(doc: DiagramDoc, id: string): DiagramDoc {
  return {
    ...doc,
    nodes: doc.nodes.filter((n) => n.id !== id),
    edges: doc.edges.filter((e) => e.from !== id && e.to !== id),
  };
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}
