import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { listMembers } from './api';
import type { SpaceMember } from './types';

const NONE: SpaceMember[] = [];

/**
 * F16: the members of one space, refreshed live by the Realtime bridge when someone joins,
 * leaves or is removed. `loaded` is true once there is a list to draw (a saved copy counts).
 * `confirmed` is true only after the server answered in this visit: "I am no longer in the
 * list" (I was removed) must be decided from that answer, never from a stale copy.
 */
export function useSpaceMembers(spaceId: string) {
  const { session } = useSession();
  const userId = session?.user.id;
  const query = useQuery({
    queryKey: queryKeys.members(userId ?? '', spaceId),
    queryFn: async () => unwrap(await listMembers(spaceId)),
    enabled: !!userId,
    ...cacheOptions('members'),
  });
  const { refetch } = query;
  const reload = useCallback(async () => {
    await refetch();
  }, [refetch]);

  return {
    members: query.data ?? NONE,
    loaded: query.isSuccess,
    confirmed: query.isFetchedAfterMount && query.isSuccess,
    error: errorText(query.error),
    reload,
  };
}
