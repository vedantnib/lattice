// In-memory progress for now. The Supabase feature (cards 08 + 14) swaps this for
// a persisted store behind the same interface, so screens don't change.

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { ConceptId } from '../core/content/types';

interface ProgressValue {
  completed: ReadonlySet<ConceptId>;
  markComplete: (id: ConceptId) => void;
  handleResetProgress: () => void;
}

const ProgressContext = createContext<ProgressValue | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [completed, setCompleted] = useState<ReadonlySet<ConceptId>>(new Set());

  const markComplete = useCallback((id: ConceptId) => {
    setCompleted((prev) => (prev.has(id) ? prev : new Set([...prev, id])));
  }, []);

  const handleResetProgress = () => {
    setCompleted(new Set([]))
  }

  const value = useMemo(() => ({ completed, markComplete, handleResetProgress }), [completed, markComplete, handleResetProgress]);
  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressValue {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside <ProgressProvider>');
  return ctx;
}
