import type { QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';

import { deleteMessageForMe, unsendMessage } from './api';
import { asUnsent } from './delete-logic';
import { forgetMessage, keepMessage } from './local/room';
import { withMessage } from './logic';
import { refreshDerived } from './refresh-derived';
import type { History, Message } from './types';

type Room = { client: QueryClient; userId: string; spaceId: string };

function write(room: Room, message: Message) {
  room.client.setQueryData<History>(queryKeys.roomMessages(room.userId, room.spaceId), (history) =>
    history ? withMessage(history, message, false) : history,
  );
}

function setHidden(room: Room, change: (ids: string[]) => string[]) {
  room.client.setQueryData<string[]>(queryKeys.roomHidden(room.userId, room.spaceId), (ids) =>
    change(ids ?? []),
  );
}

function reload(room: Room) {
  return room.client.invalidateQueries({
    queryKey: queryKeys.roomMessages(room.userId, room.spaceId),
  });
}

/**
 * Empties my message for both, at once on this phone. Returns why it failed, already
 * translated, or null. On failure the message comes back as the server has it.
 */
export async function unsend(room: Room, message: Message): Promise<string | null> {
  write(room, asUnsent(message, Date.now()));
  const result = await unsendMessage(message.id);
  if (result.error !== null) {
    // The old row first: a reload alone would leave "deleted" on screen while offline.
    write(room, message);
    void reload(room);
    return result.error;
  }
  write(room, result.data);
  keepMessage(room, result.data, false);
  return null;
}

/** Hides a message from me only, at once. Returns why it failed, or null. */
export async function deleteForMe(room: Room, messageId: string): Promise<string | null> {
  setHidden(room, (ids) => [...ids, messageId]);
  const result = await deleteMessageForMe(messageId);
  if (result.error !== null) {
    setHidden(room, (ids) => ids.filter((id) => id !== messageId));
    void reload(room);
    return result.error;
  }
  forgetMessage(room, messageId);
  // It leaves the search, star and photo lists too.
  refreshDerived(room.client, room.userId, room.spaceId);
  // The server now leaves it out of every page; reloading keeps the pages full.
  void reload(room);
  return null;
}
