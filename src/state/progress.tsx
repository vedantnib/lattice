// Progress store. On first launch the student is signed in as a guest in the background,
// and completed concepts are saved to Supabase (concept_progress). Screens only see
// useProgress(), so they don't change when the storage does.
//
// Updates are optimistic: the screen changes immediately, and if the save fails the change
// is rolled back and `error` explains why. Without Supabase settings (no .env) or when guest
// sign-in fails, status is 'offline' and progress is kept in memory only.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import type { ConceptId } from '../core/content/types';
import { describeProgressError, supabaseProgressRepo, type ProgressRepo } from '../lib/progressRepo';
import { supabase } from '../lib/supabase';

export type ProgressStatus = 'loading' | 'ready' | 'offline';

interface ProgressValue {
  completed: ReadonlySet<ConceptId>;
  status: ProgressStatus;
  error: string | null;
  markComplete: (id: ConceptId) => void;
  resetProgress: () => void;
}

const ProgressContext = createContext<ProgressValue | null>(null);

const defaultRepo: ProgressRepo | null = supabase ? supabaseProgressRepo(supabase) : null;

export function ProgressProvider({ children, repo = defaultRepo }: { children: ReactNode; repo?: ProgressRepo | null }) {
  const [completed, setCompleted] = useState<ReadonlySet<ConceptId>>(new Set());
  const [status, setStatus] = useState<ProgressStatus>(repo ? 'loading' : 'offline');
  const [error, setError] = useState<string | null>(repo ? null : 'Progress isn’t being saved: Supabase isn’t configured.');
  const [userId, setUserId] = useState<string | null>(null);

  // Latest value for callbacks, so they don't go stale between renders.
  const completedRef = useRef(completed);
  completedRef.current = completed;

  useEffect(() => {
    if (!repo) return;
    let cancelled = false;
    (async () => {
      try {
        const uid = await repo.ensureUser();
        const ids = await repo.load(uid);
        // Save anything completed while we were still signing in.
        const pending = [...completedRef.current].filter((id) => !ids.includes(id));
        await Promise.all(pending.map((id) => repo.add(uid, id)));
        if (cancelled) return;
        setUserId(uid);
        setCompleted((prev) => new Set([...prev, ...ids]));
        setStatus('ready');
      } catch (e) {
        if (cancelled) return;
        setStatus('offline');
        setError(describeProgressError(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repo]);

  const markComplete = useCallback(
    (id: ConceptId) => {
      if (completedRef.current.has(id)) return;
      setCompleted((prev) => new Set([...prev, id]));
      if (!repo || !userId) return; // offline: memory only
      setError(null);
      repo.add(userId, id).catch((e) => {
        setCompleted((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        setError(describeProgressError(e));
      });
    },
    [repo, userId],
  );

  const resetProgress = useCallback(() => {
    const before = completedRef.current;
    setCompleted(new Set());
    if (!repo || !userId) return;
    setError(null);
    repo.clear(userId).catch((e) => {
      setCompleted(before);
      setError(describeProgressError(e));
    });
  }, [repo, userId]);

  const value = useMemo(
    () => ({ completed, status, error, markComplete, resetProgress }),
    [completed, status, error, markComplete, resetProgress],
  );
  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressValue {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside <ProgressProvider>');
  return ctx;
}
