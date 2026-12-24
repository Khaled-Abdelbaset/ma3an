/** Where something of my partner's is new (the marks on the Room home and the home card). */
export type Unread = { chat: boolean; scheduled: boolean; secret: boolean };

export const NOTHING_NEW: Unread = { chat: false, scheduled: false, secret: false };

/**
 * `room_unread` returns JSON. Anything unreadable, or missing from an older database, shows no
 * mark.
 */
export function parseUnread(data: unknown): Unread {
  if (typeof data !== 'object' || data === null) return NOTHING_NEW;
  const { chat, scheduled, secret } = data as Record<keyof Unread, unknown>;
  return { chat: chat === true, scheduled: scheduled === true, secret: secret === true };
}
