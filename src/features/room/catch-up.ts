import type { QueryClient } from '@tanstack/react-query';
import { AppState } from 'react-native';

import { queryKeys } from '@/lib/query/keys';

import { onChatAsked } from './chat-asked';
import { roomStore, type Scope } from './local';
import { syncRoom } from './local/sync';
import { refreshDerived } from './refresh-derived';

/** Right after a phone wakes, the network can take some seconds to answer again. */
export const CATCH_UP_WAITS_MS = [0, 2000, 5000, 10_000];

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Fetches what the open chat may have missed. One try is not enough: a sync that cannot reach the
 * server still answers with the phone's copy, which looks like success, and the reactions and
 * ticks are fetched apart from the messages (V6-5, V6-13). This asks until all of them have been
 * answered. `refresh` re-reads the chat and rejects when one of its requests fails.
 */
export async function catchUpRoom(
  scope: Scope,
  refresh: () => Promise<unknown>,
  stopped: () => boolean,
): Promise<void> {
  for (const wait of CATCH_UP_WAITS_MS) {
    if (wait > 0) await sleep(wait);
    if (stopped()) return;
    // A build that keeps no copy asks the server from the refresh itself.
    const synced = !(await roomStore.isAvailable()) || (await syncRoom(scope));
    if (stopped()) return;
    const refreshed = await refresh().then(
      () => true,
      () => false,
    );
    if (synced && refreshed) return;
  }
}

/**
 * Catches one chat up when the app comes back to the front, and when a notification of its space
 * is tapped. Returns what stops it.
 */
export function watchForReturns(client: QueryClient, scope: Scope): () => void {
  const { userId, spaceId } = scope;
  // Each return starts over, and leaving the screen or the app ends the one in progress.
  let turn = 0;
  const refresh = () => {
    refreshDerived(client, userId, spaceId);
    return Promise.all(
      [
        queryKeys.roomMessages(userId, spaceId),
        queryKeys.roomReceipts(userId, spaceId),
        queryKeys.roomReactions(userId, spaceId),
      ].map((queryKey) => client.invalidateQueries({ queryKey }, { throwOnError: true })),
    );
  };
  const start = () => {
    const mine = ++turn;
    void catchUpRoom(scope, refresh, () => mine !== turn);
  };
  const app = AppState.addEventListener('change', (next) => {
    if (next === 'active') start();
    else turn += 1;
  });
  const stopAsked = onChatAsked((asked) => {
    if (asked === spaceId) start();
  });
  return () => {
    turn += 1;
    app.remove();
    stopAsked();
  };
}
