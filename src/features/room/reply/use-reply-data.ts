import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { quotedMessages } from '../local/room';
import type { Message } from '../types';
import { useHiddenIds } from '../use-delete-message';
import { loadPins } from './api';
import { missingQuoteIds, visiblePins } from './logic';

const NONE: Message[] = [];

/**
 * The pinned messages of one room, memory only like the rest of it. The chat's Realtime
 * subscription (use-room.ts) refreshes them.
 */
export function usePins(spaceId: string) {
  const userId = useSession().session?.user.id ?? '';
  const query = useQuery({
    queryKey: queryKeys.roomPins(userId, spaceId),
    queryFn: async () => unwrap(await loadPins(spaceId)),
    enabled: !!userId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
  const hidden = useHiddenIds(userId, spaceId);
  const pins = useMemo(() => visiblePins(query.data ?? NONE, hidden), [query.data, hidden]);
  return {
    pins,
    loading: query.isPending,
    error: errorText(query.error),
    reload: () => void query.refetch(),
  };
}

/** Every message a quote can be drawn from: the loaded ones, and older quoted ones fetched. */
export function useQuotes(spaceId: string, messages: Message[]): Map<string, Message> {
  const userId = useSession().session?.user.id ?? '';
  const ids = useMemo(() => missingQuoteIds(messages), [messages]);
  const older = useQuery({
    queryKey: queryKeys.roomQuoted(userId, spaceId, ids.join()),
    queryFn: async () => unwrap(await quotedMessages({ userId, spaceId }, ids)),
    enabled: !!userId && ids.length > 0,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
  });
  const hidden = useHiddenIds(userId, spaceId);
  return useMemo(() => {
    const byId = new Map((older.data ?? NONE).map((m) => [m.id, m]));
    for (const m of messages) byId.set(m.id, m);
    for (const id of hidden) byId.delete(id);
    return byId;
  }, [older.data, messages, hidden]);
}
