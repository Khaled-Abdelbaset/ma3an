import type { QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';

import { keepMessage } from '../local/room';
import { withMessage } from '../logic';
import type { History, Message } from '../types';
import { savePin } from './api';

type Room = { client: QueryClient; userId: string; spaceId: string };

function write(room: Room, message: Message) {
  room.client.setQueryData<History>(queryKeys.roomMessages(room.userId, room.spaceId), (history) =>
    history ? withMessage(history, message, false) : history,
  );
  room.client.setQueryData<Message[]>(queryKeys.roomPins(room.userId, room.spaceId), (pins) => {
    if (!pins) return pins;
    const others = pins.filter((m) => m.id !== message.id);
    return message.pinned_at ? [message, ...others] : others;
  });
}

/** Pins or unpins at once, then tells the server. Returns why it failed, or null. */
export async function setPin(room: Room, message: Message, pinned: boolean) {
  const key = queryKeys.roomPins(room.userId, room.spaceId);
  await room.client.cancelQueries({ queryKey: key });
  write(room, {
    ...message,
    pinned_at: pinned ? new Date().toISOString() : null,
    pinned_by: pinned ? room.userId : null,
  });
  const result = await savePin(message.id, pinned);
  if (result.error === null) {
    write(room, result.data);
    keepMessage(room, result.data, false);
  } else write(room, message);
  void room.client.invalidateQueries({ queryKey: key });
  return result.error;
}
