import { toLocalDateString } from '@/lib/date';

import { isMediaKind, type MessageMedia } from './media/logic';

import type { Cursor, History, Message, Outgoing, Receipt, Tick } from './types';

export const PAGE_SIZE = 30;
/** The database refuses longer text. */
export const MESSAGE_MAX = 4000;

/** False for kinds older versions wrote to the chat that are not shown any more. */
export function isChatKind(kind: string): boolean {
  return kind !== 'ping' && kind !== 'status';
}

/** A version 4 UUID for a message's `client_id`. It only has to be unique, not secret. */
export function newClientId(random: () => number = Math.random): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const value = Math.floor(random() * 16);
    return (char === 'x' ? value : (value & 3) | 8).toString(16);
  });
}

/** Newest first; the id settles two messages with the same time, as the database does. */
export function byNewest(a: Message, b: Message): number {
  const time = Date.parse(b.created_at) - Date.parse(a.created_at);
  if (time !== 0) return time;
  if (a.created_at !== b.created_at) return a.created_at < b.created_at ? 1 : -1;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

/** The cursor of the page after `page`, or undefined when `page` was the last one. */
export function nextCursor(page: Message[]): Cursor | undefined {
  if (page.length < PAGE_SIZE) return undefined;
  const oldest = page[page.length - 1];
  return { createdAt: oldest.created_at, id: oldest.id };
}

/** Every loaded message once, newest first. */
export function allMessages(history: History | undefined): Message[] {
  const byId = new Map<string, Message>();
  for (const page of history?.pages ?? []) for (const m of page) byId.set(m.id, m);
  return [...byId.values()].sort(byNewest);
}

/** Whether the words (or the sticker or sound) are there to be shown. */
export function hasContent(message: Message): boolean {
  if (message.unreadable) return false;
  if (message.kind === 'text') return message.body !== null;
  return (message.kind !== 'sticker' && message.kind !== 'sound') || message.item_id !== null;
}

/**
 * A row the server has emptied after delivering it (PB9) is not an edit: what the phone already
 * holds of the message stays.
 */
export function keepContent(before: Message | null | undefined, next: Message): Message {
  if (!before || next.deleted_at || next.unreadable) return next;
  if (!next.removed_at && hasContent(next)) return next;
  return {
    ...next,
    body: before.body,
    item_id: before.item_id ?? next.item_id,
    link_preview: before.link_preview,
    unreadable: before.unreadable,
  };
}

/**
 * The history with one message written into it: replaced when it is already loaded, else added
 * to the newest page when `insert` is true. A change to an old message that is not loaded is
 * left out, so it cannot appear in the middle of nothing.
 */
export function withMessage(history: History, message: Message, insert: boolean): History {
  const loaded = history.pages.some((page) => page.some((m) => m.id === message.id));
  if (loaded) {
    return {
      ...history,
      pages: history.pages.map((page) =>
        page.map((m) => (m.id === message.id ? keepContent(m, message) : m)),
      ),
    };
  }
  if (!insert) return history;
  const [first = [], ...rest] = history.pages;
  return { ...history, pages: [[message, ...first].sort(byNewest), ...rest] };
}

/**
 * The history with the newest page of the phone's copy written into it (newest first), for
 * showing what a sync has just saved before the query answers.
 */
export function withKept(history: History | undefined, rows: Message[]): History | undefined {
  if (rows.length === 0) return history;
  if (!history) return { pages: [rows], pageParams: [null] };
  return rows.reduceRight((data, message) => withMessage(data, message, true), history);
}

/** What my tick on a sent message says, from my partner's marks. */
export function tickOf(createdAt: string, partner: Receipt | undefined): Tick {
  const sentAt = Date.parse(createdAt);
  if (partner?.read_at && Date.parse(partner.read_at) >= sentAt) return 'read';
  if (partner?.delivered_at && Date.parse(partner.delivered_at) >= sentAt) return 'delivered';
  return 'sent';
}

/** The newest message my partner wrote: what "read up to here" points at. */
export function newestFromPartner(messages: Message[], myId: string): Message | undefined {
  return messages.find((m) => m.sender_id !== myId);
}

export type ThreadItem =
  | { type: 'day'; key: string; day: string }
  /** "3 new messages", above the first of them (`unread.ts`). */
  | { type: 'unread'; key: 'unread'; count: number; createdAt: string }
  | {
      type: 'message';
      key: string;
      mine: boolean;
      /** The text, or null for a deleted or not yet supported message. */
      text: string | null;
      /** The sticker id of a sticker message, else null. */
      stickerId: string | null;
      deleted: boolean;
      createdAt: string;
      tick: Tick | null;
      error: string | null;
      clientId: string;
      /** The server's id, or null while the server has not confirmed the message. */
      id: string | null;
      /** Set for a photo, voice note or sound (MA3-11): drawn by its own bubble. */
      media?: MessageMedia;
      /** The sender changed the words after sending (MA3-322). */
      edited?: boolean;
      /** The message this one answers (MA3-11). */
      replyTo?: string;
      /** The card of a link in the words, as stored: checked where it is drawn (MA3-322). */
      linkPreview?: unknown;
      /** Encrypted for keys this phone does not have. */
      unreadable?: boolean;
      /** The server removed it and this phone never had it (PB9). */
      gone?: boolean;
      /** Mine, removed by the server before my partner's phone saved it: it can be sent again. */
      expired?: boolean;
    };

type MessageRow = Extract<ThreadItem, { type: 'message' }>;

/**
 * The rows of the chat for an inverted list, so newest first: my unconfirmed messages, then the
 * history, with a day label after the oldest message of each day (which the inverted list draws
 * above it). Pings and status changes are notifications, not chat: rows that older versions
 * wrote are left out (MA3-183, MA3-322).
 */
export function buildThread(
  messages: Message[],
  outbox: Outgoing[],
  myId: string,
  partner: Receipt | undefined,
): Exclude<ThreadItem, { type: 'unread' }>[] {
  const arrived = new Set(messages.filter((m) => m.sender_id === myId).map((m) => m.client_id));
  // The key is the client id, so a bubble stays the same row when the server confirms it.
  const pending: MessageRow[] = outbox
    .filter((o) => !arrived.has(o.clientId))
    .map((o): MessageRow => ({
      type: 'message',
      key: `mine-${o.clientId}`,
      mine: true,
      text: o.itemId || o.media ? null : o.body,
      stickerId: o.itemId ?? null,
      ...(o.media ? { media: o.media } : {}),
      ...(o.replyTo ? { replyTo: o.replyTo } : {}),
      deleted: false,
      createdAt: o.createdAt,
      tick: o.status,
      error: o.error,
      clientId: o.clientId,
      id: null,
    }))
    .reverse();
  const chat = messages.filter((m) => isChatKind(m.kind));
  const sent = chat.map((m): MessageRow => {
    const mine = m.sender_id === myId;
    return {
      type: 'message',
      key: mine ? `mine-${m.client_id}` : m.id,
      mine,
      text: m.deleted_at || m.kind !== 'text' ? null : m.body,
      stickerId: m.deleted_at || m.kind !== 'sticker' ? null : m.item_id,
      deleted: m.deleted_at !== null,
      createdAt: m.created_at,
      // Ticks are about content, and a deleted message has none. One that never arrived shows
      // as failed, with the same retry as a message that could not be sent.
      tick:
        mine && !m.deleted_at
          ? m.expired_at && hasContent(m)
            ? 'failed'
            : tickOf(m.created_at, partner)
          : null,
      ...(mine && m.expired_at && !m.deleted_at && hasContent(m) ? { expired: true } : {}),
      ...(m.removed_at && !m.deleted_at && !hasContent(m) ? { gone: true } : {}),
      error: null,
      clientId: m.client_id,
      id: m.id,
      ...(m.unreadable && !m.deleted_at ? { unreadable: true } : {}),
      ...(!m.deleted_at && !m.unreadable && isMediaKind(m.kind) && m.item_id
        ? { media: { kind: m.kind, id: m.item_id } }
        : {}),
      ...(m.edited_at && !m.deleted_at ? { edited: true } : {}),
      ...(m.reply_to && !m.deleted_at ? { replyTo: m.reply_to } : {}),
      ...(m.link_preview && !m.deleted_at ? { linkPreview: m.link_preview } : {}),
    };
  });

  const rows = [...pending, ...sent];
  const thread: Exclude<ThreadItem, { type: 'unread' }>[] = [];
  rows.forEach((row, index) => {
    thread.push(row);
    const day = toLocalDateString(new Date(row.createdAt));
    const older = rows[index + 1];
    const olderDay = older ? toLocalDateString(new Date(older.createdAt)) : null;
    if (day !== olderDay) thread.push({ type: 'day', key: `day-${day}-${row.key}`, day });
  });
  return thread;
}
