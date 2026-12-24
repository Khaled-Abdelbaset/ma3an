import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { loadSecrets, subscribeToSecrets } from './api';

/** The Room's envelopes, live. Never the words. Memory only, never on disk. */
export function useSecrets(spaceId: string) {
  const userId = useSession().session?.user.id ?? '';
  const query = useQuery({
    queryKey: queryKeys.roomSecrets(userId, spaceId),
    queryFn: async () => unwrap(await loadSecrets(spaceId)),
    enabled: !!userId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
  const { refetch } = query;
  const reload = useCallback(() => void refetch(), [refetch]);
  useFocusEffect(reload);
  useEffect(
    () => (userId ? subscribeToSecrets(spaceId, reload) : undefined),
    [userId, spaceId, reload],
  );
  return {
    userId,
    list: query.data,
    loading: query.isPending,
    error: errorText(query.error),
    reload,
  };
}
