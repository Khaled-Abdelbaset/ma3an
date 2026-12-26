import { roomStore, type Scope } from './local';
import { syncRoom } from './local/sync';

/** Right after a phone wakes, the network can take some seconds to answer again. */
export const CATCH_UP_WAITS_MS = [0, 2000, 5000, 10_000];

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * The open chat's turn when the app comes back to the front (V6-5). One refetch is not enough: a
 * sync that cannot reach the server still answers with the phone's copy, which looks like
 * success, so nothing would ask again. This asks until the server has answered, and `refresh`
 * re-reads the chat after each try.
 */
export async function catchUpRoom(
  scope: Scope,
  refresh: () => void,
  stopped: () => boolean,
): Promise<void> {
  for (const wait of CATCH_UP_WAITS_MS) {
    if (wait > 0) await sleep(wait);
    if (stopped()) return;
    // A build that keeps no copy asks the server from the refetch itself, errors and all.
    const caughtUp = !(await roomStore.isAvailable()) || (await syncRoom(scope));
    if (stopped()) return;
    refresh();
    if (caughtUp) return;
  }
}
