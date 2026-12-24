import { isMediaKind, type MediaKind } from '../media/logic';
import { isChatKind } from '../logic';
import type { Message } from '../types';

/** The database refuses the 21st pin of a room (`set_message_pin`). */
export const PIN_LIMIT = 20;

/** How far a bubble follows the finger, and how far it must go to start a reply. */
export const SWIPE_MAX = 72;
export const SWIPE_TRIGGER = 48;

/**
 * How far along the reading direction the finger has gone, clamped. Swiping to reply goes
 * towards the end of the line: right in English, left in Arabic.
 */
export function swipeTravel(dx: number, rtl: boolean): number {
  return Math.min(SWIPE_MAX, Math.max(0, rtl ? -dx : dx));
}

/** A sideways drag, not the start of a scroll. */
export function isReplySwipe(dx: number, dy: number, rtl: boolean): boolean {
  return swipeTravel(dx, rtl) > 8 && Math.abs(dx) > Math.abs(dy) * 1.5;
}

/** What a quote or a pinned row shows. It comes from the quoted row itself, never from a copy. */
export type Quote =
  | { kind: 'unavailable' | 'deleted' | 'other' }
  | { kind: 'text'; text: string }
  | { kind: 'sticker'; itemId: string }
  | { kind: 'status'; presetId: string | null; body: string | null }
  | { kind: 'ping'; itemId: string }
  | { kind: 'media'; media: MediaKind };

/** `message` is undefined when it cannot be read: hidden by me, or gone. */
export function quoteOf(message: Message | undefined): Quote {
  if (!message) return { kind: 'unavailable' };
  if (message.deleted_at) return { kind: 'deleted' };
  if (message.kind === 'text' && message.body) return { kind: 'text', text: message.body };
  if (message.kind === 'sticker' && message.item_id) {
    return { kind: 'sticker', itemId: message.item_id };
  }
  if (message.kind === 'status') {
    return { kind: 'status', presetId: message.item_id, body: message.body };
  }
  if (message.kind === 'ping' && message.item_id) return { kind: 'ping', itemId: message.item_id };
  // Named by what it is; none of its content shows.
  if (isMediaKind(message.kind)) return { kind: 'media', media: message.kind };
  // A later kind: named only.
  return { kind: 'other' };
}

export function canPin(message: Message): boolean {
  return message.deleted_at === null && message.kind !== 'ping' && message.kind !== 'secret';
}

/** The quoted ids that are not among the loaded messages, sorted so the query key is stable. */
export function missingQuoteIds(messages: Message[]): string[] {
  const loaded = new Set(messages.map((m) => m.id));
  const missing = new Set<string>();
  for (const { reply_to, deleted_at } of messages) {
    if (reply_to && !deleted_at && !loaded.has(reply_to)) missing.add(reply_to);
  }
  return [...missing].sort();
}

/** The pinned list without what is unpinned, unsent or hidden by me, newest pin first. */
export function visiblePins(rows: Message[], hidden: string[]): Message[] {
  return rows
    .filter(
      (m) =>
        m.pinned_at !== null &&
        m.deleted_at === null &&
        isChatKind(m.kind) &&
        !hidden.includes(m.id),
    )
    .sort((a, b) => Date.parse(b.pinned_at as string) - Date.parse(a.pinned_at as string));
}
