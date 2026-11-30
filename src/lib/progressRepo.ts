// Reads and writes a user's completed concepts in Supabase.
// Kept separate from the React provider so the screens never talk to the database directly.

import type { SupabaseClient } from '@supabase/supabase-js';
import type { ConceptId } from '../models';

export interface ProgressRepo {
  /** Returns the signed-in user's id, signing in as a guest first if nobody is signed in. */
  ensureUser(): Promise<string>;
  load(userId: string): Promise<ConceptId[]>;
  add(userId: string, conceptId: ConceptId): Promise<void>;
  clear(userId: string): Promise<void>;
}

export function supabaseProgressRepo(client: SupabaseClient): ProgressRepo {
  return {
    async ensureUser() {
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      if (data.session) return data.session.user.id;

      const anon = await client.auth.signInAnonymously();
      if (anon.error) throw anon.error;
      if (!anon.data.user) throw new Error('Guest sign-in returned no user');
      return anon.data.user.id;
    },

    async load(userId) {
      const { data, error } = await client.from('concept_progress').select('concept_id').eq('user_id', userId);
      if (error) throw error;
      return (data ?? []).map((row: { concept_id: string }) => row.concept_id);
    },

    async add(userId, conceptId) {
      // ignoreDuplicates makes this INSERT ... ON CONFLICT DO NOTHING, so completing a concept twice
      // is harmless and no UPDATE permission is needed (the table only allows insert/select/delete).
      const { error } = await client
        .from('concept_progress')
        .upsert({ user_id: userId, concept_id: conceptId }, { onConflict: 'user_id,concept_id', ignoreDuplicates: true });
      if (error) throw error;
    },

    async clear(userId) {
      const { error } = await client.from('concept_progress').delete().eq('user_id', userId);
      if (error) throw error;
    },
  };
}

/** Turns Supabase and network errors into a sentence a person can act on. */
export function describeProgressError(e: unknown, fallback = 'Something went wrong while saving your progress.'): string {
  const err = e as { code?: string; message?: string } | null;
  if (err?.code === 'anonymous_provider_disabled') {
    return 'Guest sign-in is turned off in Supabase. Enable anonymous sign-ins under Authentication (card 23).';
  }
  if (err?.message && /network request failed|failed to fetch/i.test(err.message)) {
    return 'Can’t reach the server. Check your connection.';
  }
  return err?.message ?? fallback;
}
