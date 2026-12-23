import type { QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';

import { newClientId } from '../logic';
import { drawStroke, eraseStrokes } from './api';
import { fromRow, upsert, type Stroke } from './logic';

/**
 * My changes to the board on their way. They live in the query cache (memory only), so leaving
 * the board does not lose them: a stroke that could not be saved stays on screen until it is.
 */
export type Board = { client: QueryClient; userId: string; spaceId: string };
export type PendingStroke = Stroke & { failed: string | null };

/** One change after the other per board, so an erase never overtakes its own stroke. */
const queues = new WeakMap<QueryClient, Map<string, Promise<unknown>>>();

function inTurn<T>(board: Board, job: () => Promise<T>): Promise<T> {
  const byBoard = queues.get(board.client) ?? new Map<string, Promise<unknown>>();
  queues.set(board.client, byBoard);
  const key = `${board.userId}:${board.spaceId}`;
  const next = (byBoard.get(key) ?? Promise.resolve()).then(job);
  byBoard.set(key, next);
  return next;
}

const pendingKey = (b: Board) => queryKeys.boardPending(b.userId, b.spaceId);
const hidingKey = (b: Board) => queryKeys.boardHiding(b.userId, b.spaceId);

function setPending(board: Board, change: (items: PendingStroke[]) => PendingStroke[]) {
  board.client.setQueryData<PendingStroke[]>(pendingKey(board), (items) => change(items ?? []));
}

function setHiding(board: Board, change: (ids: string[]) => string[]) {
  board.client.setQueryData<string[]>(hidingKey(board), (ids) => change(ids ?? []));
}

/** Puts a server row on the board, from my own call or from Realtime. */
export function receive(board: Board, stroke: Stroke) {
  board.client.setQueryData<Stroke[]>(queryKeys.boardStrokes(board.userId, board.spaceId), (list) =>
    upsert(list ?? [], stroke),
  );
  setPending(board, (items) => items.filter((item) => item.id !== stroke.id));
}

function save(board: Board, id: string): Promise<void> {
  return inTurn(board, async () => {
    const item = board.client
      .getQueryData<PendingStroke[]>(pendingKey(board))
      ?.find((s) => s.id === id);
    // Erased or undone before its turn came: nothing to save.
    if (!item) return;
    const result = await drawStroke(board.spaceId, item);
    if (result.error !== null) {
      setPending(board, (items) =>
        items.map((s) => (s.id === id ? { ...s, failed: result.error } : s)),
      );
      return;
    }
    receive(board, fromRow(result.data));
  });
}

/** A stroke as the finger made it. */
export type Drawing = Pick<Stroke, 'tool' | 'size' | 'color' | 'rgb' | 'points'>;

/** Shows my stroke at once and saves it. */
export function draw(board: Board, drawn: Drawing): Promise<void> {
  const stroke: PendingStroke = {
    id: newClientId(),
    authorId: board.userId,
    ...drawn,
    createdAt: new Date().toISOString(),
    erased: false,
    failed: null,
  };
  setPending(board, (items) => [...items, stroke]);
  return save(board, stroke.id);
}

/** Saves the failed strokes again, with the same ids so none can appear twice. */
export function retryFailed(board: Board): Promise<unknown> {
  const failed = (board.client.getQueryData<PendingStroke[]>(pendingKey(board)) ?? []).filter(
    (s) => s.failed !== null,
  );
  setPending(board, (items) => items.map((s) => ({ ...s, failed: null })));
  return Promise.all(failed.map((s) => save(board, s.id)));
}

/**
 * Takes strokes off the board at once and erases them on the server. Returns the error when the
 * server said no; the strokes then show again.
 */
export function erase(board: Board, ids: string[]): Promise<string | null> {
  if (ids.length === 0) return Promise.resolve(null);
  setHiding(board, (hidden) => [...hidden, ...ids]);
  // A stroke never sent needs no save. The server is still told: a save whose answer was lost
  // may have arrived, and it ignores ids it does not know.
  setPending(board, (items) => items.filter((s) => !ids.includes(s.id)));
  return inTurn(board, async () => {
    const result = await eraseStrokes(board.spaceId, ids);
    if (result.error === null) {
      for (const row of result.data) receive(board, fromRow(row));
      // Ids the server skipped (already erased, or never saved) must not stay on screen either.
      board.client.setQueryData<Stroke[]>(
        queryKeys.boardStrokes(board.userId, board.spaceId),
        (list) => list?.map((s) => (ids.includes(s.id) ? { ...s, points: [], erased: true } : s)),
      );
    } else {
      void board.client.invalidateQueries({
        queryKey: queryKeys.boardStrokes(board.userId, board.spaceId),
      });
    }
    setHiding(board, (hidden) => hidden.filter((id) => !ids.includes(id)));
    return result.error;
  });
}
