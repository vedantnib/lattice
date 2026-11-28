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
