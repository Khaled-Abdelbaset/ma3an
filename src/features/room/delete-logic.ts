import type { History, Message } from './types';

/** The server's limit (`unsend_message`, decision Q9). Here only to decide what to offer. */
export const UNSEND_WINDOW_MS = 15 * 60 * 1000;

/** True when "unsend for everyone" is worth offering. The server has the last word. */
export function canUnsend(message: Message, myId: string, now: number): boolean {
  return (
    message.sender_id === myId &&
    message.deleted_at === null &&
    now - Date.parse(message.created_at) < UNSEND_WINDOW_MS
  );
}

/** The message as it will look once unsent, to draw it before the server answers. */
export function asUnsent(message: Message, now: number): Message {
  return { ...message, body: null, item_id: null, deleted_at: new Date(now).toISOString() };
}

export function findMessage(history: History | undefined, id: string): Message | undefined {
  return history?.pages.flat().find((m) => m.id === id);
}
