import type { Message } from '../types';

/** The starred list with one message added at the top, or taken out. */
export function withStar(list: readonly Message[], message: Message, starred: boolean): Message[] {
  const others = list.filter((m) => m.id !== message.id);
  return starred ? [message, ...others] : others;
}

/** What the list and the marks show: nothing unsent, nothing I deleted for me. */
export function visibleStars(list: readonly Message[], hidden: readonly string[]): Message[] {
  return list.filter((m) => m.deleted_at === null && !hidden.includes(m.id));
}
