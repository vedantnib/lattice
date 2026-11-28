// Content model: Concept → Lesson → PracticeProblem → Rubric + reference design.
// Concepts link to each other through `prerequisites`, forming the "lattice".
// Lessons are typed blocks (not Markdown) so they render natively with no parser.

import type { DiagramDoc } from '../diagram/types';

export type ConceptId = string;

export type LessonBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'bullets'; items: string[] }
  | { type: 'callout'; tone: 'tip' | 'warning' | 'interview'; text: string }
  | { type: 'tradeoffs'; pros: string[]; cons: string[] }
  | { type: 'diagram'; caption: string; diagram: DiagramDoc };

export interface CheckQuestion {
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface Lesson {
  title: string;
  summary: string; // one line, shown on the concept map
  minutes: number; // estimated reading time
  blocks: LessonBlock[];
  check: CheckQuestion;
}

export interface RubricItem {
  id: string;
  text: string; // something a good answer includes, e.g. "Puts a cache in front of the DB"
}

export interface PracticeProblem {
  id: string;
  prompt: string;
  hints: string[];
  rubric: RubricItem[];
  reference: DiagramDoc;
  referenceNotes: string;
}

export interface Concept {
  id: ConceptId;
  title: string;
  prerequisites: ConceptId[];
  status: 'published' | 'draft';
  lesson: Lesson;
  problems: PracticeProblem[];
}

export interface Catalog {
  concepts: Concept[];
}
