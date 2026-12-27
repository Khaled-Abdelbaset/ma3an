import type { Query, QueryClient } from '@tanstack/react-query';
import { AppState } from 'react-native';

import { queryKeys } from '@/lib/query/keys';

import { roomStore } from './local';
import { syncRoom } from './local/sync';
import type { MyRoom } from './my-room';
import { onRoomAsked } from './room-asked';

/** Right after a phone wakes, the network can take some seconds to answer again. */
export const CATCH_UP_WAITS_MS = [0, 2000, 5000, 10_000];

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * One try is not enough: a sync that cannot reach the server still answers with the phone's copy,
 * which looks like success (V6-5). This asks until the sync and every refetch have been answered.
 * `sync` says whether the server was reached; `refresh` rejects when one of its requests fails.
 */
export async function catchUpRoom(
  sync: () => Promise<boolean>,
  refresh: () => Promise<unknown>,
  stopped: () => boolean,
): Promise<void> {
  for (const wait of CATCH_UP_WAITS_MS) {
    if (wait > 0) await sleep(wait);
    if (stopped()) return;
    const synced = await sync();
    if (stopped()) return;
    const refreshed = await refresh().then(
      () => true,
      () => false,
    );
    if (synced && refreshed) return;
  }
}

/** A sent photo or sound never changes, and a chat can have many on screen. */
const changes = (query: Query) => query.queryKey[2] !== 'media' && query.queryKey[2] !== 'sound';
const isReactions = (query: Query) => query.queryKey[3] === 'reactions';

/**
 * Catches every open Room screen up when the app comes back to the front, and when a notification
 * of the Room asks for it: chat, reactions, ticks, pins, stars, photos, unread marks, secrets,
 * scheduled messages, board, dates, memories and moods. Screens that are closed are only marked,
 * and fetch when opened. Returns what stops it.
 */
export function watchForReturns(client: QueryClient, userId: string): () => void {
  // Each return starts over, and leaving the app ends the one in progress.
  let turn = 0;
  // The messages first, into the phone's copy: the chat and its lists are read from there.
  const sync = async () => {
    const room = client.getQueryData<MyRoom | null>(queryKeys.myRoom(userId));
    if (!room || !(await roomStore.isAvailable())) return true;
    return syncRoom({ userId, spaceId: room.id });
  };
  const refresh = () =>
    Promise.all([
      client.invalidateQueries(
        { queryKey: ['room', userId], predicate: (query) => changes(query) && !isReactions(query) },
        { throwOnError: true },
      ),
      // The one `start` asked for is waited for, not started over.
      client.invalidateQueries(
        { queryKey: ['room', userId], predicate: isReactions },
        { throwOnError: true, cancelRefetch: false },
      ),
      client.invalidateQueries({ queryKey: ['status', userId] }, { throwOnError: true }),
    ]);
  const start = () => {
    const mine = ++turn;
    // Reactions are no part of the sync, so they do not wait for it (V7-5).
    void client.invalidateQueries({ queryKey: ['room', userId], predicate: isReactions });
    void catchUpRoom(sync, refresh, () => mine !== turn);
  };
  const app = AppState.addEventListener('change', (next) => {
    if (next === 'active') start();
    else turn += 1;
  });
  const stopAsked = onRoomAsked(start);
  return () => {
    turn += 1;
    app.remove();
    stopAsked();
  };
}
