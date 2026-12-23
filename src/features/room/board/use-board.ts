import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { loadStrokes, subscribeToBoard } from './api';
import { fromRow, myLastStroke, reconcile, visibleStrokes, type Stroke } from './logic';
import * as outbox from './outbox';

const NO_PENDING: outbox.PendingStroke[] = [];
const NO_STROKES: Stroke[] = [];
const NO_IDS: string[] = [];

/**
 * One couple's shared board: the saved strokes, live changes while open, and my own drawing,
 * erasing and undo. Memory only, like all Room data. `partnerId` changing (someone joined or
 * left) loads the board again.
 */
export function useBoard(spaceId: string, partnerId: string | undefined) {
  const { session } = useSession();
  const userId = session?.user.id ?? '';
  const client = useQueryClient();
  const board = useMemo(() => ({ client, userId, spaceId }), [client, userId, spaceId]);
  const [eraseError, setEraseError] = useState<string | null>(null);

  const key = queryKeys.boardStrokes(userId, spaceId);
  const saved = useQuery({
    queryKey: key,
    queryFn: async () => {
      const before = client.getQueryData<Stroke[]>(key) ?? NO_STROKES;
      const rows = unwrap(await loadStrokes(spaceId));
      const now = client.getQueryData<Stroke[]>(key) ?? NO_STROKES;
      return reconcile(before, now, rows.map(fromRow));
    },
    enabled: !!userId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    // Never show another board while this one loads.
    placeholderData: undefined,
  });
  // Written by `outbox.ts`; never fetched.
  const pending = useQuery({
    queryKey: queryKeys.boardPending(userId, spaceId),
    queryFn: () => NO_PENDING,
    enabled: false,
    gcTime: Infinity,
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
  const hiding = useQuery({
    queryKey: queryKeys.boardHiding(userId, spaceId),
    queryFn: () => NO_IDS,
    enabled: false,
    gcTime: Infinity,
    meta: PRIVATE_META,
    placeholderData: undefined,
  });

  const catchUp = useCallback(() => {
    const filter = { queryKey: queryKeys.boardStrokes(userId, spaceId) };
    const running = client.isFetching(filter) > 0;
    // A first load already running may have read the board before we started listening, and it
    // cannot be restarted: load once more after it.
    void client.invalidateQueries(filter).then(() => {
      if (running) void client.invalidateQueries(filter);
    });
    void outbox.retryFailed(board);
  }, [client, userId, spaceId, board]);

  useEffect(() => {
    if (!userId) return;
    const stop = subscribeToBoard(spaceId, {
      onStroke: (row) => outbox.receive(board, fromRow(row)),
      onSubscribed: catchUp,
    });
    const app = AppState.addEventListener('change', (next) => {
      if (next === 'active') catchUp();
    });
    return () => {
      app.remove();
      stop();
    };
  }, [userId, spaceId, board, catchUp]);

  useEffect(() => {
    if (userId && partnerId) catchUp();
  }, [userId, partnerId, catchUp]);

  const strokes = useMemo(
    () =>
      visibleStrokes(saved.data ?? NO_STROKES, pending.data ?? NO_PENDING, hiding.data ?? NO_IDS),
    [saved.data, pending.data, hiding.data],
  );

  const draw = useCallback((drawn: outbox.Drawing) => void outbox.draw(board, drawn), [board]);
  const erase = useCallback(
    (ids: string[]) => {
      setEraseError(null);
      void outbox.erase(board, ids).then((error) => error && setEraseError(error));
    },
    [board],
  );
  const last = myLastStroke(strokes, userId);
  const failed = pending.data?.find((s) => s.failed !== null);

  return {
    userId,
    strokes,
    loading: saved.isPending,
    loaded: saved.data !== undefined,
    error: errorText(saved.error),
    reload: () => void saved.refetch(),
    draw,
    erase,
    /** Removes my own last stroke; undoing an eraser stroke brings the ink back. */
    undo: last ? () => erase([last.id]) : undefined,
    /** Empties the board for both. The database takes 1000 ids at a time. */
    clear: () => {
      for (let i = 0; i < strokes.length; i += 1000) {
        erase(strokes.slice(i, i + 1000).map((s) => s.id));
      }
    },
    /** Why the last stroke could not be saved, or the last erase failed. */
    saveError: failed?.failed ?? eraseError,
    retry: () => {
      setEraseError(null);
      void outbox.retryFailed(board);
    },
  };
}
