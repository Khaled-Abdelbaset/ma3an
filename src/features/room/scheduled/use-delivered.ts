import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { subscribeToIncoming } from '../api';
import { deliveredMessages } from '../local/saved';

/** Arrived scheduled messages, mine and my partner's, read again when one arrives. */
export function useDelivered(spaceId: string) {
  const userId = useSession().session?.user.id ?? '';
  const query = useQuery({
    queryKey: queryKeys.roomDelivered(userId, spaceId),
    queryFn: async () => unwrap(await deliveredMessages({ userId, spaceId })),
    enabled: !!userId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
  const { refetch } = query;
  const reload = useCallback(() => void refetch(), [refetch]);
  useFocusEffect(reload);
  // Joins a read already on its way, so whoever waits for it gets its answer.
  const refresh = useCallback(() => refetch({ cancelRefetch: false }), [refetch]);
  useEffect(() => (userId ? subscribeToIncoming(userId, reload) : undefined), [userId, reload]);
  return {
    userId,
    list: query.data,
    loading: query.isPending,
    error: errorText(query.error),
    reload,
    refresh,
  };
}
