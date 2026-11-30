import type { Lesson } from './lesson';
import type { PracticeProblem } from './practiceProblem';

export type ConceptId = string;
export type ConceptStatus = 'published' | 'draft';

/**
 * One node of the lattice. Concepts link through `prerequisites`.
 * Drafts appear on the map as "coming soon" and have no lesson yet.
 */
export interface Concept {
  id: ConceptId;
  title: string;
  summary: string; // one line, shown on the concept map
  position: number; // default order on the map
  status: ConceptStatus;
  prerequisites: ConceptId[];
  lesson: Lesson | null;
  problems: PracticeProblem[];
}
