// Shapes of rows as they come back from Supabase (snake_case, JSON columns untyped).
// Only the mappers in this folder read these; the rest of the app uses the model objects.
// Must match supabase/migrations/20261129000000_content_tables.sql.

export interface ConceptRow {
  id: string;
  title: string;
  summary: string;
  position: number;
  status: string; // 'draft' | 'published'
}

export interface PrerequisiteRow {
  concept_id: string;
  prerequisite_id: string;
}

export interface LessonRow {
  id: string;
  concept_id: string;
  position: number;
  title: string;
  minutes: number;
  blocks: unknown; // jsonb array of lesson blocks
}

export interface QuestionRow {
  id: string;
  lesson_id: string;
  position: number;
  prompt: string;
  options: string[];
  answer_index: number;
  explanation: string;
  difficulty: number;
}

export interface PracticeProblemRow {
  id: string;
  concept_id: string;
  position: number;
  prompt: string;
  hints: string[];
  rubric: unknown; // jsonb array of { id, text }
  reference: unknown; // jsonb DiagramDoc
  reference_notes: string;
}

/** Everything the content screens need, as fetched in one round of queries. */
export interface ContentRows {
  concepts: ConceptRow[];
  prerequisites: PrerequisiteRow[];
  lessons: LessonRow[];
  questions: QuestionRow[];
  problems: PracticeProblemRow[];
}
