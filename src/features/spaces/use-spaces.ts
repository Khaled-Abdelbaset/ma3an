import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions } from '@/lib/query/policy';
import { useIsOnline } from '@/lib/query/connectivity';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { listSpaces } from './api';
import type { SpaceSummary } from './types';

const NONE: SpaceSummary[] = [];

/**
 * My spaces, one shared cache entry for every screen (Home, settings, invite, notifications):
 * shown at once from the last copy and checked in the background. Reloaded when someone
 * joins, leaves or removes me (F8, by the Realtime bridge in `lib/realtime.ts`); `reload` is for the screens to call after their own changes.
 * `loading` is true only while there is nothing to show yet.
 */
export function useSpaces() {
  const { session } = useSession();
  const userId = session?.user.id;
  const query = useQuery({
    queryKey: queryKeys.spaces(userId ?? ''),
    queryFn: async () => unwrap(await listSpaces(userId as string)),
    enabled: !!userId,
    ...cacheOptions('spaces'),
  });
  const online = useIsOnline();
  const { refetch } = query;

  const reload = useCallback(async () => {
    await refetch();
  }, [refetch]);

  return {
    spaces: query.data ?? NONE,
    loading: query.isPending && !!userId,
    // Offline with a saved list is not an error: the screen shows the offline banner instead.
    error: !online && query.data ? null : errorText(query.error),
    reload,
  };
}
