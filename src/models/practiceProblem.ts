import { emptyDiagram, parseDiagram, type DiagramDoc } from './diagram';
import type { PracticeProblemRow } from './rows';

export interface RubricItem {
  id: string;
  text: string; // something a good answer includes, e.g. "Puts a cache in front of the DB"
}

/** A design prompt the student draws an answer to, then self-grades against the rubric. */
export interface PracticeProblem {
  id: string;
  conceptId: string;
  prompt: string;
  hints: string[];
  rubric: RubricItem[];
  reference: DiagramDoc;
  referenceNotes: string;
}

export function practiceProblemFromRow(row: PracticeProblemRow): PracticeProblem {
  const rubric = Array.isArray(row.rubric)
    ? row.rubric.filter((r): r is RubricItem => typeof r?.id === 'string' && typeof r?.text === 'string')
    : [];
  return {
    id: row.id,
    conceptId: row.concept_id,
    prompt: row.prompt,
    hints: Array.isArray(row.hints) ? row.hints.map(String) : [],
    rubric,
    reference: parseDiagram(row.reference) ?? emptyDiagram(),
    referenceNotes: row.reference_notes,
  };
}
