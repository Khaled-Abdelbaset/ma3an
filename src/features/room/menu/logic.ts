/** Where something of my partner's is new (the Room home's menu marks). */
export type Unread = { chat: boolean; scheduled: boolean };

export const NOTHING_NEW: Unread = { chat: false, scheduled: false };

/** `room_unread` returns JSON. Anything unreadable shows no mark. */
export function parseUnread(data: unknown): Unread {
  if (typeof data !== 'object' || data === null) return NOTHING_NEW;
  const { chat, scheduled } = data as { chat?: unknown; scheduled?: unknown };
  return { chat: chat === true, scheduled: scheduled === true };
}
