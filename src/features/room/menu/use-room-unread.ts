import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';

import { subscribeToIncoming } from '../api';
import { loadUnread } from './api';
import { NOTHING_NEW } from './logic';

/**
 * The marks of the Room home and of its card on home: read when the screen comes to the front,
 * when the app returns, and when something arrives.
 */
export function useRoomUnread(spaceId: string) {
  const userId = useSession().session?.user.id ?? '';
  const query = useQuery({
    queryKey: queryKeys.roomUnread(userId, spaceId),
    queryFn: () => loadUnread(spaceId),
    enabled: !!userId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
  const { refetch } = query;
  const reload = useCallback(() => void refetch(), [refetch]);
  useFocusEffect(reload);
  useEffect(() => (userId ? subscribeToIncoming(userId, reload) : undefined), [userId, reload]);
  useEffect(() => {
    const app = AppState.addEventListener('change', (next) => {
      if (next === 'active') reload();
    });
    return () => app.remove();
  }, [reload]);
  return query.data ?? NOTHING_NEW;
}
