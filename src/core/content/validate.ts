// Catches content mistakes at build/test time instead of in front of a student.

import type { Catalog, Concept } from './types';
import type { DiagramDoc } from '../diagram/types';

export interface ValidationError {
  conceptId?: string;
  message: string;
}

export function validateCatalog(catalog: Catalog): ValidationError[] {
  const errors: ValidationError[] = [];
  const ids = new Set<string>();

  for (const c of catalog.concepts) {
    if (ids.has(c.id)) errors.push({ conceptId: c.id, message: `duplicate concept id "${c.id}"` });
    ids.add(c.id);
  }

  const byId = new Map(catalog.concepts.map((c) => [c.id, c]));
  for (const c of catalog.concepts) {
    for (const p of c.prerequisites) {
      if (p === c.id) errors.push({ conceptId: c.id, message: 'concept lists itself as a prerequisite' });
      else if (!ids.has(p)) errors.push({ conceptId: c.id, message: `unknown prerequisite "${p}"` });
      else if (c.status === 'published' && byId.get(p)?.status === 'draft') {
        // Students could never unlock it.
        errors.push({ conceptId: c.id, message: `published concept depends on draft "${p}"` });
      }
    }
    errors.push(...validateConcept(c));
  }

  const cycle = findCycle(catalog.concepts);
  if (cycle) errors.push({ message: `prerequisite cycle: ${cycle.join(' -> ')}` });

  return errors;
}

function validateConcept(c: Concept): ValidationError[] {
  const errors: ValidationError[] = [];
  const err = (message: string) => errors.push({ conceptId: c.id, message });

  const { check } = c.lesson;
  if (check.options.length < 2) err('check question needs at least 2 options');
  if (!Number.isInteger(check.answerIndex) || check.answerIndex < 0 || check.answerIndex >= check.options.length) {
    err(`check question answerIndex ${check.answerIndex} is out of range`);
  }

  if (c.status === 'published') {
    if (c.lesson.blocks.length === 0) err('published concept has an empty lesson');
    if (c.problems.length === 0) err('published concept has no practice problems');
  }

  const problemIds = new Set<string>();
  for (const p of c.problems) {
    if (problemIds.has(p.id)) err(`duplicate problem id "${p.id}"`);
    problemIds.add(p.id);
    if (p.rubric.length === 0) err(`problem "${p.id}" has an empty rubric`);
    for (const msg of validateDiagram(p.reference)) err(`problem "${p.id}" reference: ${msg}`);
  }

  for (const b of c.lesson.blocks) {
    if (b.type === 'diagram') for (const msg of validateDiagram(b.diagram)) err(`lesson diagram: ${msg}`);
  }

  return errors;
}

export function validateDiagram(d: DiagramDoc): string[] {
  const errors: string[] = [];
  const nodeIds = new Set<string>();
  for (const n of d.nodes) {
    if (nodeIds.has(n.id)) errors.push(`duplicate node id "${n.id}"`);
    nodeIds.add(n.id);
  }
  const edgeIds = new Set<string>();
  for (const e of d.edges) {
    if (edgeIds.has(e.id)) errors.push(`duplicate edge id "${e.id}"`);
    edgeIds.add(e.id);
    if (!nodeIds.has(e.from)) errors.push(`edge "${e.id}" starts at unknown node "${e.from}"`);
    if (!nodeIds.has(e.to)) errors.push(`edge "${e.id}" ends at unknown node "${e.to}"`);
  }
  return errors;
}

/** Returns one prerequisite cycle as a list of ids, or null if the graph is acyclic. */
export function findCycle(concepts: Concept[]): string[] | null {
  const prereqs = new Map(concepts.map((c) => [c.id, c.prerequisites]));
  const state = new Map<string, 'visiting' | 'done'>();
  const path: string[] = [];

  const visit = (id: string): string[] | null => {
    if (state.get(id) === 'done') return null;
    if (state.get(id) === 'visiting') return [...path.slice(path.indexOf(id)), id];
    state.set(id, 'visiting');
    path.push(id);
    for (const p of prereqs.get(id) ?? []) {
      if (!prereqs.has(p)) continue; // unknown ids are reported elsewhere
      const cycle = visit(p);
      if (cycle) return cycle;
    }
    path.pop();
    state.set(id, 'done');
    return null;
  };

  for (const c of concepts) {
    const cycle = visit(c.id);
    if (cycle) return cycle;
  }
  return null;
}
