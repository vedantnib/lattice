// Concept map state: a concept unlocks once all its prerequisites are completed.
// Draft concepts appear on the map as "coming soon" and can't be opened.

import type { Catalog, ConceptId } from '../content/types';

export type ConceptState = 'completed' | 'unlocked' | 'locked' | 'coming_soon';

export interface ConceptStatus {
  id: ConceptId;
  state: ConceptState;
  missing: ConceptId[]; // prerequisites still to complete (empty unless locked)
}

export function conceptStatuses(catalog: Catalog, completed: ReadonlySet<ConceptId>): ConceptStatus[] {
  return learningOrder(catalog).map((id) => {
    const c = catalog.concepts.find((x) => x.id === id)!;
    if (c.status === 'draft') return { id, state: 'coming_soon', missing: [] };
    if (completed.has(id)) return { id, state: 'completed', missing: [] };
    const missing = c.prerequisites.filter((p) => !completed.has(p));
    return { id, state: missing.length === 0 ? 'unlocked' : 'locked', missing };
  });
}

export function canOpen(status: ConceptStatus): boolean {
  return status.state === 'unlocked' || status.state === 'completed';
}

/**
 * Orders concepts so every prerequisite comes before the concepts that need it
 * (stable: keeps catalog order where the graph allows). Throws on a cycle.
 */
export function learningOrder(catalog: Catalog): ConceptId[] {
  const remaining = [...catalog.concepts];
  const placed = new Set<ConceptId>();
  const order: ConceptId[] = [];
  while (remaining.length > 0) {
    const i = remaining.findIndex((c) => c.prerequisites.every((p) => placed.has(p)));
    if (i === -1) throw new Error('learningOrder: catalog has a prerequisite cycle');
    const [next] = remaining.splice(i, 1);
    placed.add(next.id);
    order.push(next.id);
  }
  return order;
}
