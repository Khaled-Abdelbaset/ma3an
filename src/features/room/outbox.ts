import type { QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';

import { sendMessage } from './api';
import { newClientId, withMessage } from './logic';
import type { History, Outgoing } from './types';

/**
 * My messages on their way. They live in the query cache (memory only, never on disk) instead of
 * in the screen, so leaving the Room does not lose a message that is being sent or has failed.
 */
type Room = { client: QueryClient; userId: string; spaceId: string };

/** One send after the other per room, so messages arrive in the order they were written. */
const queues = new WeakMap<QueryClient, Map<string, Promise<void>>>();

function update(room: Room, change: (items: Outgoing[]) => Outgoing[]) {
  room.client.setQueryData<Outgoing[]>(queryKeys.roomOutbox(room.userId, room.spaceId), (items) =>
    change(items ?? []),
  );
}

function patch(room: Room, clientId: string, changes: Partial<Outgoing>) {
  update(room, (items) =>
    items.map((item) => (item.clientId === clientId ? { ...item, ...changes } : item)),
  );
}

function dispatch(room: Room, item: Outgoing): Promise<void> {
  const { clientId, body, itemId, replyTo } = item;
  const byRoom = queues.get(room.client) ?? new Map<string, Promise<void>>();
  queues.set(room.client, byRoom);
  const key = `${room.userId}:${room.spaceId}`;
  const next = (byRoom.get(key) ?? Promise.resolve()).then(async () => {
    const result = await sendMessage(room.spaceId, clientId, body, itemId, replyTo);
    if (result.error !== null) {
      patch(room, clientId, { status: 'failed', error: result.error });
      return;
    }
    // The confirmed row goes into the history before the pending one leaves: no flicker.
    room.client.setQueryData<History>(
      queryKeys.roomMessages(room.userId, room.spaceId),
      (history) => (history ? withMessage(history, result.data, true) : history),
    );
    update(room, (items) => items.filter((item) => item.clientId !== clientId));
  });
  byRoom.set(key, next);
  return next;
}

function enqueue(room: Room, body: string, itemId?: string, replyTo?: string): Promise<void> {
  const item: Outgoing = {
    clientId: newClientId(),
    body,
    ...(itemId ? { itemId } : {}),
    ...(replyTo ? { replyTo } : {}),
    createdAt: new Date().toISOString(),
    status: 'sending',
    error: null,
  };
  update(room, (items) => [...items, item]);
  return dispatch(room, item);
}

/** Shows the message at once and sends it. Blank text is ignored. */
export function send(room: Room, text: string, replyTo?: string): Promise<void> {
  const body = text.trim();
  if (!body) return Promise.resolve();
  return enqueue(room, body, undefined, replyTo);
}

/** The same for a sticker: the message carries its id only. */
export function sendSticker(room: Room, itemId: string, replyTo?: string): Promise<void> {
  return enqueue(room, '', itemId, replyTo);
}

/** Sends a failed message again, with the same client id so it cannot arrive twice. */
export function retry(room: Room, clientId: string): Promise<void> {
  const item = room.client
    .getQueryData<Outgoing[]>(queryKeys.roomOutbox(room.userId, room.spaceId))
    ?.find((o) => o.clientId === clientId);
  if (!item || item.status !== 'failed') return Promise.resolve();
  patch(room, clientId, { status: 'sending', error: null });
  return dispatch(room, item);
}

/** Gives up on a failed message. */
export function discard(room: Room, clientId: string) {
  update(room, (items) => items.filter((item) => item.clientId !== clientId));
}
