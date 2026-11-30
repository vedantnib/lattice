// Catches content mistakes before they reach a student: in tests, and at runtime after the
// catalog is loaded from the database (broken concepts are reported, not rendered).

import type { Catalog, Concept, DiagramDoc } from '../../models';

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

  if (c.status === 'published') {
    if (!c.lesson) err('published concept has no lesson');
    else {
      if (c.lesson.blocks.length === 0) err('published concept has an empty lesson');
      if (c.lesson.questions.length === 0) err('published concept has no check questions');
    }
    if (c.problems.length === 0) err('published concept has no practice problems');
  }

  for (const q of c.lesson?.questions ?? []) {
    if (q.options.length < 2) err(`question "${q.id}" needs at least 2 options`);
    if (!Number.isInteger(q.answerIndex) || q.answerIndex < 0 || q.answerIndex >= q.options.length) {
      err(`question "${q.id}" answerIndex ${q.answerIndex} is out of range`);
    }
  }

  const problemIds = new Set<string>();
  for (const p of c.problems) {
    if (problemIds.has(p.id)) err(`duplicate problem id "${p.id}"`);
    problemIds.add(p.id);
    if (p.rubric.length === 0) err(`problem "${p.id}" has an empty rubric`);
    for (const msg of validateDiagram(p.reference)) err(`problem "${p.id}" reference: ${msg}`);
  }

  for (const b of c.lesson?.blocks ?? []) {
    if (b.type === 'diagram') for (const msg of validateDiagram(b.diagram)) err(`lesson diagram: ${msg}`);
  }

  return errors;
}

/**
 * Content comes from the database and is edited by hand, so a mistake must not crash a screen.
 * Concepts with errors (or in a prerequisite cycle) are downgraded to drafts, which show as
 * "coming soon". Returns the safe catalog plus the errors, for logging.
 */
export function sanitizeCatalog(catalog: Catalog): { catalog: Catalog; errors: ValidationError[] } {
  const errors = validateCatalog(catalog);
  const broken = new Set(errors.map((e) => e.conceptId).filter((id): id is string => !!id));
  for (const id of findCycle(catalog.concepts) ?? []) broken.add(id);
  if (broken.size === 0) return { catalog, errors };
  return {
    catalog: { concepts: catalog.concepts.map((c) => (broken.has(c.id) ? { ...c, status: 'draft' as const } : c)) },
    errors,
  };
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
