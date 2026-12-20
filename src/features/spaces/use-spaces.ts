import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { listSpaces, subscribeToSpaceChanges } from './api';
import type { SpaceSummary } from './types';

const NONE: SpaceSummary[] = [];

/**
 * My spaces, one shared cache entry for every screen (Home, settings, invite, notifications):
 * shown at once from the last copy and checked in the background. Reloaded when someone
 * joins, leaves or removes me (F8); `reload` is for the screens to call after their own changes.
 * `loading` is true only while there is nothing to show yet.
 */
export function useSpaces() {
  const { session } = useSession();
  const userId = session?.user.id;
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.spaces(userId ?? ''),
    queryFn: async () => unwrap(await listSpaces(userId as string)),
    enabled: !!userId,
    ...cacheOptions('spaces'),
  });
  const { refetch } = query;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reload = useCallback(async () => {
    await refetch();
  }, [refetch]);

  useEffect(() => {
    if (!userId) return;
    // A burst of events (e.g. several check-ins) triggers one refetch, not many.
    const unsubscribe = subscribeToSpaceChanges(() => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(
        () => void queryClient.invalidateQueries({ queryKey: queryKeys.spaces(userId) }),
        400,
      );
    });
    return () => {
      if (timer.current) clearTimeout(timer.current);
      unsubscribe();
    };
  }, [queryClient, userId]);

  return {
    spaces: query.data ?? NONE,
    loading: query.isPending && !!userId,
    error: errorText(query.error),
    reload,
  };
}
