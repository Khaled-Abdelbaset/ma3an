import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { loadReceipts } from '../api';
import { loadDelivered } from './api';

/** Arrived scheduled messages, with my partner's delivered and read marks. */
export function useDelivered(spaceId: string) {
  const userId = useSession().session?.user.id ?? '';
  const options = {
    enabled: !!userId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  };
  const messages = useQuery({
    queryKey: queryKeys.roomDelivered(userId, spaceId),
    queryFn: async () => unwrap(await loadDelivered(spaceId)),
    ...options,
  });
  const receipts = useQuery({
    queryKey: queryKeys.roomReceipts(userId, spaceId),
    queryFn: async () => unwrap(await loadReceipts(spaceId)),
    ...options,
  });
  const { refetch } = messages;
  const { refetch: refetchReceipts } = receipts;
  const reload = useCallback(() => {
    void refetch();
    void refetchReceipts();
  }, [refetch, refetchReceipts]);
  useFocusEffect(reload);
  return {
    userId,
    list: messages.data,
    partnerReceipt: receipts.data?.find((r) => r.user_id !== userId),
    loading: messages.isPending,
    error: errorText(messages.error),
    reload,
  };
}
