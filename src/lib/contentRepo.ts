// Fetches lesson content from Supabase. Returns raw rows; src/models turns them into objects.
// Row-level security only returns what's published, and needs no sign-in.

import type { SupabaseClient } from '@supabase/supabase-js';
import type { ContentRows } from '../models';

export async function fetchContentRows(client: SupabaseClient): Promise<ContentRows> {
  const [concepts, prerequisites, lessons, questions, problems] = await Promise.all([
    client.from('concepts').select('id, title, summary, position, status').order('position'),
    client.from('concept_prerequisites').select('concept_id, prerequisite_id'),
    client.from('lessons').select('id, concept_id, position, title, minutes, blocks').order('position'),
    client
      .from('questions')
      .select('id, lesson_id, position, prompt, options, answer_index, explanation, difficulty')
      .order('position'),
    client
      .from('practice_problems')
      .select('id, concept_id, position, prompt, hints, rubric, reference, reference_notes')
      .order('position'),
  ]);
  for (const r of [concepts, prerequisites, lessons, questions, problems]) {
    if (r.error) throw r.error;
  }
  return {
    concepts: concepts.data ?? [],
    prerequisites: prerequisites.data ?? [],
    lessons: lessons.data ?? [],
    questions: questions.data ?? [],
    problems: problems.data ?? [],
  };
}

/** Records which option a student picked. The database decides whether it was correct. */
export async function recordAttempt(client: SupabaseClient, questionId: string, chosenIndex: number): Promise<void> {
  const { error } = await client.from('question_attempts').insert({ question_id: questionId, chosen_index: chosenIndex });
  if (error) throw error;
}
