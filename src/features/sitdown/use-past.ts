import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { loadPastCycles, loadSitMonth } from './api';

/** The months already sat, in memory only. */
export function usePastMonths(spaceId: string) {
  const userId = useSession().session?.user.id ?? '';
  return useQuery({
    queryKey: queryKeys.sitPast(userId, spaceId),
    queryFn: async () => unwrap(await loadPastCycles(spaceId)),
    enabled: !!userId && !!spaceId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
}

export function useSitMonth(spaceId: string, cycleId: string) {
  const userId = useSession().session?.user.id ?? '';
  const query = useQuery({
    queryKey: queryKeys.sitMonth(userId, spaceId, cycleId),
    queryFn: async () => unwrap(await loadSitMonth(spaceId, cycleId)),
    enabled: !!userId && !!spaceId && !!cycleId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
  return { ...query, userId };
}
