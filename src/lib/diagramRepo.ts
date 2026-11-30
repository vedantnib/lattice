// Saves and loads canvas diagrams in the `diagrams` table.
// user_id is filled in by the database (default auth.uid()), and row-level security limits
// every query to the signed-in user's own diagrams.

import type { SupabaseClient } from '@supabase/supabase-js';
import { parseDiagram, type DiagramDoc } from '../models';
import { validateDiagram } from '../core/content/validate';

export interface SavedDiagram {
  id: string;
  doc: DiagramDoc;
}

/** Inserts a new diagram, or updates it when `id` is given. Returns the diagram id. */
export async function saveDiagram(
  client: SupabaseClient,
  input: { id?: string | null; conceptId: string; problemId?: string | null; doc: DiagramDoc },
): Promise<string> {
  const problems = validateDiagram(input.doc);
  if (problems.length > 0) throw new Error(`Diagram is invalid: ${problems.join('; ')}`);

  if (input.id) {
    const { error } = await client.from('diagrams').update({ doc: input.doc }).eq('id', input.id);
    if (error) throw error;
    return input.id;
  }
  const { data, error } = await client
    .from('diagrams')
    .insert({ concept_id: input.conceptId, problem_id: input.problemId ?? null, doc: input.doc })
    .select('id')
    .single();
  if (error) throw error;
  return (data as { id: string }).id;
}

/** The user's most recently edited diagram for a concept (and problem, if given), or null. */
export async function loadLatestDiagram(
  client: SupabaseClient,
  conceptId: string,
  problemId?: string,
): Promise<SavedDiagram | null> {
  let query = client.from('diagrams').select('id, doc').eq('concept_id', conceptId);
  if (problemId) query = query.eq('problem_id', problemId);
  const { data, error } = await query.order('updated_at', { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  const row = data as { id: string; doc: unknown } | null;
  const doc = row ? parseDiagram(row.doc) : null;
  return row && doc ? { id: row.id, doc } : null;
}
