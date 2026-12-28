import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { useTranslation } from '@/i18n';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { loadReceipts, markRoomRead, subscribeToRoom } from './api';
import { deleteForMe } from './delete-message';
import { roomStore } from './local';
import { chatPage, keepMessage } from './local/room';
import { onNewsKept } from './local/sync';
import { useMediaOutbox } from './media/use-media-outbox';
import { findOriginal, type Loaded } from './reply/jump';
import {
  allMessages,
  buildThread,
  isChatKind,
  newestFromPartner,
  nextCursor,
  PAGE_SIZE,
  withKept,
  withMessage,
} from './logic';
import * as outbox from './outbox';
import { sendAgain } from './send-again';
import { refreshDerived } from './refresh-derived';
import type { Cursor, History, Message, Outgoing } from './types';
import { useHiddenIds } from './use-delete-message';
import { keepChatMark, useUnreadLine } from './use-unread-line';

const NO_OUTGOING: Outgoing[] = [];

/**
 * One couple room: the history (30 at a time, older pages on demand), live messages and ticks,
 * and sending. The history is read from the phone's copy (`local/`, PB2), so the chat opens at
 * once and can be read offline; a fetch asks the server for news, keeps it and reads the copy.
 * Messages not yet sent are kept apart (`outbox.ts`, MS8).
 *
 * `active` is true while the person can actually see the chat; only then are messages marked read.
 */
export function useRoom(spaceId: string, partnerId: string | undefined, active: boolean) {
  const { session } = useSession();
  const { t } = useTranslation();
  const userId = session?.user.id ?? '';
  const client = useQueryClient();

  const history = useInfiniteQuery({
    queryKey: queryKeys.roomMessages(userId, spaceId),
    queryFn: async ({ pageParam }) => unwrap(await chatPage({ userId, spaceId }, pageParam)),
    initialPageParam: null as Cursor | null,
    getNextPageParam: (lastPage) => nextCursor(lastPage),
    enabled: !!userId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    // Never show another room's messages while this one loads.
    placeholderData: undefined,
  });
  const receipts = useQuery({
    queryKey: queryKeys.roomReceipts(userId, spaceId),
    queryFn: async () => unwrap(await loadReceipts(spaceId)),
    enabled: !!userId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
  // Written by `outbox.ts`; never fetched, and kept until it is empty or the person signs out.
  const outgoing = useQuery({
    queryKey: queryKeys.roomOutbox(userId, spaceId),
    queryFn: () => NO_OUTGOING,
    enabled: false,
    gcTime: Infinity,
    meta: PRIVATE_META,
    placeholderData: undefined,
  });

  // What the phone holds is shown at once, and again as soon as a sync saves new messages,
  // while the fetch above is still asking the server.
  useEffect(() => {
    if (!userId) return;
    const show = () =>
      void roomStore.page({ userId, spaceId }, null, PAGE_SIZE).then((rows) => {
        client.setQueryData<History>(queryKeys.roomMessages(userId, spaceId), (data) =>
          withKept(data, rows),
        );
      });
    show();
    return onNewsKept((scope) => {
      if (scope.userId === userId && scope.spaceId === spaceId) show();
    });
  }, [client, userId, spaceId]);

  useEffect(() => {
    if (!userId) return;
    const messagesKey = queryKeys.roomMessages(userId, spaceId);
    const receiptsKey = queryKeys.roomReceipts(userId, spaceId);
    const reactionsKey = queryKeys.roomReactions(userId, spaceId);
    // A pin, an edit or an unsent message changes the pinned list and older quotes (MA3-11),
    // and what a search found (MA3-322).
    const refreshPinsAndQuotes = () => refreshDerived(client, userId, spaceId);
    return subscribeToRoom(spaceId, {
      onMessage: (message, isNew) => {
        // The copy first: the lists refreshed below are read from it.
        if (isChatKind(message.kind)) keepMessage({ userId, spaceId }, message, isNew);
        if (!isNew) refreshPinsAndQuotes();
        client.setQueryData<History>(messagesKey, (data) =>
          data ? withMessage(data, message, isNew) : data,
        );
        // A fetch that started before this event would write the older answer over it.
        if (client.isFetching({ queryKey: messagesKey })) {
          void client.invalidateQueries({ queryKey: messagesKey });
        }
      },
      onReceipts: () => void client.invalidateQueries({ queryKey: receiptsKey }),
      onReactions: () => void client.invalidateQueries({ queryKey: reactionsKey }),
      onSubscribed: () => {
        refreshPinsAndQuotes();
        void client.invalidateQueries({ queryKey: messagesKey });
        void client.invalidateQueries({ queryKey: receiptsKey });
        void client.invalidateQueries({ queryKey: reactionsKey });
      },
    });
  }, [client, userId, spaceId]);

  const hidden = useHiddenIds(userId, spaceId);
  const messages = useMemo(
    () => allMessages(history.data).filter((m) => !hidden.includes(m.id)),
    [history.data, hidden],
  );
  const partnerReceipt = receipts.data?.find((r) => r.user_id === partnerId);
  const media = useMediaOutbox(userId, spaceId);
  const thread = useMemo(() => {
    // Both outboxes, oldest first, as the thread expects.
    const waiting = [...(outgoing.data ?? NO_OUTGOING), ...media.pending].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt),
    );
    return buildThread(messages, waiting, userId, partnerReceipt).map((item) =>
      item.type === 'message' && item.expired ? { ...item, error: t('room.notDelivered') } : item,
    );
  }, [messages, outgoing.data, media.pending, userId, partnerReceipt, t]);

  const room = useMemo(() => ({ client, userId, spaceId }), [client, userId, spaceId]);
  const send = useCallback(
    (text: string, replyTo?: string) => void outbox.send(room, text, replyTo),
    [room],
  );
  const sendSticker = useCallback(
    (itemId: string, replyTo?: string) => void outbox.sendSticker(room, itemId, replyTo),
    [room],
  );
  /** A message of mine that never arrived: retry sends it again from this phone's copy. */
  const expired = useCallback(
    (clientId: string) =>
      messages.find((m) => m.client_id === clientId && m.expired_at && m.sender_id === userId),
    [messages, userId],
  );
  // Each outbox ignores an id that is not its own.
  const { retry: retryMedia, discard: discardMedia } = media;
  const retry = useCallback(
    (clientId: string) => {
      const lost = expired(clientId);
      if (lost) return void sendAgain(room, lost);
      void outbox.retry(room, clientId);
      retryMedia(clientId);
    },
    [room, retryMedia, expired],
  );
  const discard = useCallback(
    (clientId: string) => {
      const lost = expired(clientId);
      if (lost) return void deleteForMe(room, lost.id);
      outbox.discard(room, clientId);
      discardMedia(clientId);
    },
    [room, discardMedia, expired],
  );

  const { refetch, fetchNextPage, hasNextPage, isFetchingNextPage, isFetching } = history;
  const loadOlder = useCallback(() => {
    if (hasNextPage && !isFetching) void fetchNextPage();
  }, [hasNextPage, isFetching, fetchNextPage]);

  const { isFetchedAfterMount, isFetchNextPageError } = history;
  const { ready, place } = useUnreadLine({
    userId,
    spaceId,
    messages,
    fresh: isFetchedAfterMount && !isFetching && history.data !== undefined,
    hasOlder: hasNextPage,
    olderFailed: isFetchNextPageError,
    pages: history.data?.pages.length ?? 0,
    loadOlder,
  });
  const shown = useMemo(() => place(thread), [place, thread]);

  // Not before the unread line has read where I was: marking moves that place.
  const lastRead = useRef<string | null>(null);
  const newest = newestFromPartner(messages, userId);
  useEffect(() => {
    if (!active) {
      // Marked again on the next visit: read receipts may have been switched on meanwhile.
      lastRead.current = null;
      return;
    }
    if (!ready || !newest || lastRead.current === newest.id) return;
    lastRead.current = newest.id;
    keepChatMark(userId, spaceId, newest.created_at);
    void markRoomRead(spaceId, newest.id).then((ok) => {
      if (!ok) lastRead.current = null;
    });
  }, [active, ready, newest, userId, spaceId]);

  /**
   * Makes sure a quoted message is loaded, fetching older pages as needed (MA3-322). The list
   * keeps its place meanwhile, so the screen scrolls only once it is there.
   */
  const reach = useCallback(
    (id: string, target: Message | undefined) => {
      const step = (result: typeof history): Loaded => ({
        messages: allMessages(result.data),
        hasMore: result.hasNextPage,
        failed: result.isError,
      });
      return findOriginal({
        id,
        target,
        hidden,
        current: { messages: allMessages(history.data), hasMore: hasNextPage, failed: false },
        // A page already on its way is waited for, not started again.
        older: async () => step(await fetchNextPage({ cancelRefetch: false })),
      });
    },
    [history.data, hasNextPage, fetchNextPage, hidden],
  );

  return {
    thread: shown,
    reach,
    messages,
    /** No history yet and no answer: draw skeletons. */
    loading: history.isPending,
    loaded: history.data !== undefined,
    error: errorText(history.error),
    reload: () => void refetch(),
    loadOlder,
    loadingOlder: isFetchingNextPage,
    olderFailed: history.isFetchNextPageError,
    send,
    sendSticker,
    sendPhoto: media.sendPhoto,
    sendVoice: media.sendVoice,
    sendSound: media.sendSound,
    retry,
    discard,
  };
}
