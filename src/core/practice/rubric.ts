// Self-grading a practice attempt against the problem's rubric (the checklist of what a good
// answer includes). Pure logic so it's unit-tested and could run server-side later.

import type { DiagramDoc, RubricItem } from '../../models';

export interface RubricScore {
  covered: number;
  total: number;
  missing: RubricItem[];
  /** Short verdict shown after grading. */
  verdict: string;
}

export function scoreRubric(rubric: RubricItem[], checked: ReadonlySet<string>): RubricScore {
  const missing = rubric.filter((r) => !checked.has(r.id));
  const total = rubric.length;
  const covered = total - missing.length;
  let verdict: string;
  if (total === 0) verdict = 'No checklist for this problem.';
  else if (covered === total) verdict = 'You covered everything. Nice work.';
  else if (covered / total >= 0.5) verdict = `You covered ${covered} of ${total}. Review what you missed below.`;
  else verdict = `You covered ${covered} of ${total}. Worth re-reading the lesson and trying again.`;
  return { covered, total, missing, verdict };
}

/** Only ids that exist in the rubric are stored, so a stale or edited rubric can't break the record. */
export function checkedIdsToSave(rubric: RubricItem[], checked: ReadonlySet<string>): string[] {
  return rubric.filter((r) => checked.has(r.id)).map((r) => r.id);
}

/** A design needs at least two connected components before it's worth comparing. */
export function readyToCompare(doc: DiagramDoc): { ok: boolean; reason?: string } {
  if (doc.nodes.length < 2) return { ok: false, reason: 'Add at least two components first.' };
  if (doc.edges.length < 1) return { ok: false, reason: 'Connect your components with at least one arrow.' };
  return { ok: true };
}
