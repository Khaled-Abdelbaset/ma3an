import { useCallback, useEffect, useRef, useState } from 'react';

import { useSession } from '@/features/auth/session-provider';

import { listSpaces, subscribeToSpaceChanges } from './api';
import type { SpaceSummary } from './types';

/**
 * My spaces, kept fresh: loaded on mount, reloaded when someone joins, leaves or removes me
 * (F8), and exposed as `reload` for the screens to call after their own changes.
 * On any error the list is reloaded from the server rather than patched locally.
 */
export function useSpaces() {
  const { session } = useSession();
  const userId = session?.user.id;
  const [spaces, setSpaces] = useState<SpaceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reload = useCallback(async () => {
    if (!userId) return;
    const result = await listSpaces(userId);
    if (result.error === null) {
      setSpaces(result.data);
      setError(null);
    } else {
      setError(result.error);
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    // Deferred one tick so the first load is not a synchronous setState inside the effect.
    const first = setTimeout(reload, 0);
    // A burst of events (e.g. several check-ins) triggers one reload, not many.
    const unsubscribe = subscribeToSpaceChanges(() => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(reload, 400);
    });
    return () => {
      clearTimeout(first);
      if (timer.current) clearTimeout(timer.current);
      unsubscribe();
    };
  }, [reload]);

  return { spaces, loading, error, reload, setSpaces };
}
