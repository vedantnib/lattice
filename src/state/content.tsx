// Lesson content for the whole app. Loads rows from Supabase, maps them to model objects
// (src/models), and hides any concept that fails validation instead of crashing a screen.
//
// The last good download is cached on the device, so lessons open instantly and still work
// offline. On launch the cache is shown first, then replaced when fresh content arrives.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { sanitizeCatalog } from '../core/content/validate';
import { buildCatalog, emptyCatalog, type Catalog, type ContentRows } from '../models';
import { fetchContentRows } from '../lib/contentRepo';
import { describeProgressError } from '../lib/progressRepo';
import { supabase } from '../lib/supabase';

const CACHE_KEY = 'lattice.content.v1';

export type ContentStatus = 'loading' | 'ready' | 'error';

interface ContentValue {
  catalog: Catalog;
  status: ContentStatus;
  /** Why loading failed, or why cached content is being shown. */
  error: string | null;
  /** True when showing cached content because the latest download failed. */
  stale: boolean;
  reload: () => void;
}

const ContentContext = createContext<ContentValue | null>(null);

type Loader = () => Promise<ContentRows>;

const defaultLoader: Loader = () => {
  if (!supabase) return Promise.reject(new Error('Lessons can’t load: Supabase isn’t configured (see README).'));
  return fetchContentRows(supabase);
};

function toCatalog(rows: ContentRows): Catalog {
  const { catalog, errors } = sanitizeCatalog(buildCatalog(rows));
  if (errors.length > 0) console.warn('Lattice content problems (affected concepts shown as coming soon):', errors);
  return catalog;
}

export function ContentProvider({ children, load = defaultLoader }: { children: ReactNode; load?: Loader }) {
  const [catalog, setCatalog] = useState<Catalog>(emptyCatalog());
  const [status, setStatus] = useState<ContentStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);

  const fetchFresh = useCallback(
    async (haveCache: boolean) => {
      try {
        const rows = await load();
        setCatalog(toCatalog(rows));
        setStatus('ready');
        setError(null);
        setStale(false);
        AsyncStorage.setItem(CACHE_KEY, JSON.stringify(rows)).catch(() => {});
      } catch (e) {
        setError(describeProgressError(e, 'Couldn’t load lessons.'));
        if (haveCache) setStale(true);
        else setStatus('error');
      }
    },
    [load],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let haveCache = false;
      try {
        const cached = await AsyncStorage.getItem(CACHE_KEY);
        if (cached && !cancelled) {
          setCatalog(toCatalog(JSON.parse(cached) as ContentRows));
          setStatus('ready');
          haveCache = true;
        }
      } catch {
        // A broken cache is ignored; fresh content replaces it below.
      }
      if (!cancelled) await fetchFresh(haveCache);
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchFresh]);

  const reload = useCallback(() => {
    setStatus((s) => (s === 'error' ? 'loading' : s));
    fetchFresh(catalog.concepts.length > 0);
  }, [fetchFresh, catalog.concepts.length]);

  const value = useMemo(() => ({ catalog, status, error, stale, reload }), [catalog, status, error, stale, reload]);
  return <ContentContext.Provider value={value}>{children}</ContentContext.Provider>;
}

export function useContent(): ContentValue {
  const ctx = useContext(ContentContext);
  if (!ctx) throw new Error('useContent must be used inside <ContentProvider>');
  return ctx;
}
