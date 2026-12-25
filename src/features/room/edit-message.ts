import type { QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';

import { editMessage } from './api';
import { attachLinkPreview } from './links/attach';
import { keepMessage } from './local/room';
import { withMessage } from './logic';
import { refreshDerived } from './refresh-derived';
import type { History } from './types';

type Room = { client: QueryClient; userId: string; spaceId: string };

/**
 * Saves new words for my message. Nothing is changed on screen until the server agrees, and
 * nothing is kept for later: on failure the words stay in the composer. Returns why it failed,
 * already translated, or null.
 */
export async function saveEdit(
  room: Room,
  messageId: string,
  body: string,
): Promise<string | null> {
  const result = await editMessage(messageId, body);
  if (result.error !== null) return result.error;
  keepMessage(room, result.data, false);
  const key = queryKeys.roomMessages(room.userId, room.spaceId);
  room.client.setQueryData<History>(key, (history) =>
    history ? withMessage(history, result.data, false) : history,
  );
  // A fetch that started before the save would write the old words over the new.
  if (room.client.isFetching({ queryKey: key })) {
    void room.client.invalidateQueries({ queryKey: key });
  }
  refreshDerived(room.client, room.userId, room.spaceId);
  // New words may hold a new link; the server dropped the card of one that is gone.
  void attachLinkPreview(room, result.data);
  return null;
}
