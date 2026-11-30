// Records finished practice attempts. The database keeps only rubric ids that exist on the
// problem and checks the diagram belongs to the student (see the practice_attempts migration).

import type { SupabaseClient } from '@supabase/supabase-js';

export async function recordPracticeAttempt(
  client: SupabaseClient,
  attempt: { problemId: string; diagramId: string | null; checkedRubric: string[] },
): Promise<void> {
  const { error } = await client.from('practice_attempts').insert({
    problem_id: attempt.problemId,
    diagram_id: attempt.diagramId,
    checked_rubric: attempt.checkedRubric,
  });
  if (error) throw error;
}
