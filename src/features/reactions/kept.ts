/**
 * V7-5: the reactions are kept in the phone's copy beside the messages, so the chat shows them
 * at once instead of after the server has answered and every one has been opened.
 */
import { roomStore, type Scope } from '@/features/room/local';

import { loadReactions, type Result } from './api';
import type { Reaction } from './logic';

const KEY = 'reactions';

export function keptReactions(scope: Scope): Promise<Reaction[] | null> {
  return roomStore.getValue<Reaction[]>(scope, KEY);
}

/** From the server, kept for next time. */
export async function fetchReactions(
  scope: Scope,
  known: Reaction[] | undefined,
): Promise<Result<Reaction[]>> {
  const epoch = roomStore.epoch();
  const result = await loadReactions(scope.spaceId, known);
  if (result.data) await roomStore.setValue(scope, KEY, result.data, epoch);
  return result;
}
