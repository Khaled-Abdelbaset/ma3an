import { useCallback, useEffect, useRef, useState } from 'react';

import { listMembers, subscribeToMembers } from './api';
import type { SpaceMember } from './types';

/**
 * F16: the members of one space, reloaded live when someone joins, leaves or is removed.
 * `loaded` turns true after the first answer, so a screen can tell "not loaded yet" from
 * "I am no longer in the list" (I was removed) and step away.
 */
export function useSpaceMembers(spaceId: string) {
  const [members, setMembers] = useState<SpaceMember[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reload = useCallback(async () => {
    const result = await listMembers(spaceId);
    if (result.error === null) {
      setMembers(result.data);
      setError(null);
      setLoaded(true);
    } else {
      setError(result.error);
    }
  }, [spaceId]);

  useEffect(() => {
    const first = setTimeout(reload, 0);
    const unsubscribe = subscribeToMembers(spaceId, () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(reload, 300);
    });
    return () => {
      clearTimeout(first);
      if (timer.current) clearTimeout(timer.current);
      unsubscribe();
    };
  }, [spaceId, reload]);

  return { members, loaded, error, reload };
}
