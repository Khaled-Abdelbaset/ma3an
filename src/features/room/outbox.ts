import type { QueryClient } from '@tanstack/react-query';

import { createOfflineQueue } from '@/lib/offline-queue';
import { queryKeys } from '@/lib/query/keys';

import { sendMessage } from './api';
import { attachLinkPreview } from './links/attach';
import { keepMessage } from './local/room';
import { newClientId, withMessage } from './logic';
import type { History, Outgoing } from './types';

/**
 * My messages on their way (MS8). The screen reads them from the query cache; the same list is
 * kept on disk, only until each one is sent, so a message written without internet survives the
 * app being closed. What has been sent is in the Room's copy (`local/`, PB2).
 */
type Room = { client: QueryClient; userId: string; spaceId: string };

type Stored = {
  /** The message's client id: the server stores it once however often it is sent. */
  id: string;
  spaceId: string;
  body: string;
  itemId?: string;
  replyTo?: string;
  createdAt: string;
  failed: boolean;
  error: string | null;
};

/** A message nobody managed to send in this time is dropped rather than sent out of the blue. */
export const MAX_WAIT_MS = 7 * 24 * 60 * 60 * 1000;

const disk = createOfflineQueue<Stored>('messages');

/** One sender per room, so messages arrive in the order they were written. */
const running = new WeakMap<QueryClient, Map<string, Promise<void>>>();

function items(room: Room): Outgoing[] {
  return (
    room.client.getQueryData<Outgoing[]>(queryKeys.roomOutbox(room.userId, room.spaceId)) ?? []
  );
}

function update(room: Room, change: (items: Outgoing[]) => Outgoing[]) {
  const key = queryKeys.roomOutbox(room.userId, room.spaceId);
  // Kept while no screen watches it: it holds messages that are still to be sent.
  room.client.setQueryDefaults(key, { gcTime: Infinity });
  room.client.setQueryData<Outgoing[]>(key, (current) => change(current ?? []));
}

function save(room: Room, item: Outgoing) {
  void disk.put(room.userId, {
    id: item.clientId,
    spaceId: room.spaceId,
    body: item.body,
    itemId: item.itemId,
    replyTo: item.replyTo,
    createdAt: item.createdAt,
    failed: item.status === 'failed',
    error: item.error,
  });
}

function patch(room: Room, clientId: string, changes: Partial<Outgoing>) {
  update(room, (list) =>
    list.map((item) => (item.clientId === clientId ? { ...item, ...changes } : item)),
  );
  // Not after sign-out or a discard: a removed message must not come back to the disk.
  const item = items(room).find((o) => o.clientId === clientId);
  if (item) save(room, item);
}

function drop(room: Room, clientId: string) {
  update(room, (list) => list.filter((item) => item.clientId !== clientId));
  void disk.remove(room.userId, clientId);
}

/**
 * Sends what waits, oldest first. A message the server refuses is marked failed and the next one
 * goes; when the server cannot be reached everything waits, so the order holds.
 */
function drain(room: Room): Promise<void> {
  const byRoom = running.get(room.client) ?? new Map<string, Promise<void>>();
  running.set(room.client, byRoom);
  const key = `${room.userId}:${room.spaceId}`;
  const current = byRoom.get(key);
  if (current) return current;

  const run = (async () => {
    await null; // So `byRoom.set` below happens before the `finally`.
    try {
      for (;;) {
        const item = items(room).find((o) => o.status !== 'failed');
        if (!item) return;
        const { clientId, body, itemId, replyTo } = item;
        patch(room, clientId, { status: 'sending', error: null });
        const result = replyTo
          ? await sendMessage(room.spaceId, clientId, itemId ? '' : body, itemId, replyTo)
          : itemId
            ? await sendMessage(room.spaceId, clientId, '', itemId)
            : await sendMessage(room.spaceId, clientId, body);
        if (result.error === null) {
          // The confirmed row goes into the history before the pending one leaves: no flicker.
          room.client.setQueryData<History>(
            queryKeys.roomMessages(room.userId, room.spaceId),
            (history) => (history ? withMessage(history, result.data, true) : history),
          );
          keepMessage(room, result.data, true);
          drop(room, clientId);
          // Not waited for: the next message does not queue behind a website.
          void attachLinkPreview(room, result.data);
        } else if (result.transient) {
          for (const o of items(room)) {
            if (o.status !== 'failed') {
              patch(room, o.clientId, { status: 'waiting', error: result.waiting ?? null });
            }
          }
          return;
        } else {
          patch(room, clientId, { status: 'failed', error: result.error });
        }
      }
    } finally {
      byRoom.delete(key);
    }
  })();
  byRoom.set(key, run);
  return run;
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
  update(room, (list) => [...list, item]);
  save(room, item);
  return drain(room);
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
  const item = items(room).find((o) => o.clientId === clientId);
  if (!item || item.status !== 'failed') return Promise.resolve();
  patch(room, clientId, { status: 'sending', error: null });
  return drain(room);
}

/** Gives up on a message that has not been sent. */
export function discard(room: Room, clientId: string) {
  drop(room, clientId);
}

/** Tries every room that has something waiting: the network is back, or the app is in front. */
export async function flush(client: QueryClient, userId: string): Promise<void> {
  const rooms = client
    .getQueriesData<Outgoing[]>({ queryKey: ['room', userId] })
    .filter(([key, list]) => key[3] === 'outbox' && !!list?.length)
    .map(([key]) => key[2] as string);
  await Promise.all(rooms.map((spaceId) => drain({ client, userId, spaceId })));
}

/** At start: brings back what was not sent before the app was closed, and sends it. */
export async function restore(
  client: QueryClient,
  userId: string,
  now: number = Date.now(),
): Promise<void> {
  for (const stored of await disk.list(userId)) {
    if (!(now - Date.parse(stored.createdAt) < MAX_WAIT_MS)) {
      void disk.remove(userId, stored.id);
      continue;
    }
    const room = { client, userId, spaceId: stored.spaceId };
    if (items(room).some((o) => o.clientId === stored.id)) continue;
    update(room, (list) => [
      ...list,
      {
        clientId: stored.id,
        body: stored.body,
        ...(stored.itemId ? { itemId: stored.itemId } : {}),
        ...(stored.replyTo ? { replyTo: stored.replyTo } : {}),
        createdAt: stored.createdAt,
        status: stored.failed ? 'failed' : 'waiting',
        error: stored.error,
      },
    ]);
  }
  await flush(client, userId);
}
