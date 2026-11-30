// Diagram document: the JSON shape the canvas edits and Postgres stores (jsonb).
// Pure TypeScript — no React Native imports, so it runs anywhere (app, tests, edge functions).

export const COMPONENT_KINDS = [
  'client',
  'load_balancer',
  'service',
  'cache',
  'database',
  'queue',
  'cdn',
  'object_storage',
] as const;

export type ComponentKind = (typeof COMPONENT_KINDS)[number];

export interface DiagramNode {
  id: string;
  kind: ComponentKind;
  label: string;
  x: number;
  y: number;
}

export interface DiagramEdge {
  id: string;
  from: string; // node id
  to: string; // node id
  label?: string;
}

export interface DiagramDoc {
  version: 1;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

export const emptyDiagram = (): DiagramDoc => ({ version: 1, nodes: [], edges: [] });

const KIND_SET = new Set<string>(COMPONENT_KINDS);

/**
 * Turns diagram JSON from the database into a DiagramDoc. Returns null if it isn't a diagram
 * at all; drops individual nodes or edges with missing fields or unknown component kinds.
 */
export function parseDiagram(json: unknown): DiagramDoc | null {
  const d = json as { nodes?: unknown; edges?: unknown } | null;
  if (!d || typeof d !== 'object' || !Array.isArray(d.nodes) || !Array.isArray(d.edges)) return null;
  const nodes: DiagramNode[] = [];
  for (const raw of d.nodes) {
    const n = raw as Record<string, unknown>;
    if (
      typeof n?.id === 'string' &&
      typeof n.kind === 'string' &&
      KIND_SET.has(n.kind) &&
      typeof n.x === 'number' &&
      typeof n.y === 'number'
    ) {
      nodes.push({ id: n.id, kind: n.kind as ComponentKind, label: typeof n.label === 'string' ? n.label : '', x: n.x, y: n.y });
    }
  }
  const nodeIds = new Set(nodes.map((n) => n.id));
  const edges: DiagramEdge[] = [];
  for (const raw of d.edges) {
    const e = raw as Record<string, unknown>;
    if (typeof e?.id === 'string' && typeof e.from === 'string' && typeof e.to === 'string' && nodeIds.has(e.from) && nodeIds.has(e.to)) {
      edges.push({ id: e.id, from: e.from, to: e.to, ...(typeof e.label === 'string' ? { label: e.label } : {}) });
    }
  }
  return { version: 1, nodes, edges };
}
