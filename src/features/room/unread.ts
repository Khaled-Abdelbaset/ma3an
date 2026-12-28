import { isChatKind, type ThreadItem } from './logic';
import type { Message } from './types';

/**
 * The line above the first of my partner's messages that I had not read when the chat opened
 * (MA3-322). The mark is the time of the newest one I had read, in milliseconds; 0 when I never
 * read any.
 */

/** As many older pages as are fetched to reach the mark; past them the count is what is held. */
export const MAX_UNREAD_PAGES = 20;

/**
 * The mark from the two places it is kept: the server (undefined: it could not be asked; null:
 * nothing read yet) and this phone. Null when neither can say, and then there is no line.
 */
export function readMark(
  server: string | null | undefined,
  local: string | null | undefined,
): number | null {
  const times = [server, local].flatMap((at) => (at ? [Date.parse(at)] : []));
  if (times.length > 0) return Math.max(...times);
  return server === null ? 0 : null;
}

/** True while the oldest message held (they are newest first) is still newer than the mark. */
export function needsOlder(messages: Message[], mark: number): boolean {
  const oldest = messages[messages.length - 1];
  return !!oldest && Date.parse(oldest.created_at) > mark;
}

/**
 * The thread (newest first) with the line in it: just after the first unread row, which the
 * inverted list draws above that row and under its day label. `upTo` is the newest message there
 * was when the chat opened, so what arrives while it is open is not counted.
 */
export function withUnreadLine(
  thread: ThreadItem[],
  messages: Message[],
  myId: string,
  mark: number,
  upTo: number,
): ThreadItem[] {
  const unread = messages.filter((m) => {
    const at = Date.parse(m.created_at);
    return m.sender_id !== myId && isChatKind(m.kind) && !m.deleted_at && at > mark && at <= upTo;
  });
  const first = unread[unread.length - 1];
  if (!first) return thread;
  const index = thread.findIndex((item) => item.type === 'message' && item.id === first.id);
  if (index < 0) return thread;
  const line: ThreadItem = {
    type: 'unread',
    key: 'unread',
    count: unread.length,
    createdAt: first.created_at,
  };
  return [...thread.slice(0, index + 1), line, ...thread.slice(index + 1)];
}
