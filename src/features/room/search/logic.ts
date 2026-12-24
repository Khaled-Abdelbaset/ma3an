import { byNewest } from '../logic';
import type { Message } from '../types';

export const SEARCH_MIN = 2;
export const SEARCH_MAX = 100;
/** The size of one page of `search_messages()`. */
export const SEARCH_PAGE = 30;
/** How long after the last key before the server is asked. */
export const SEARCH_DELAY_MS = 400;
/** How much of the chat is shown around a result: a little after it, more of what led to it. */
export const CONTEXT_OLDER = 15;
export const CONTEXT_NEWER = 10;

/** The words to search for, or null while there are too few to ask. */
export function searchTerm(typed: string): string | null {
  const term = typed.trim();
  // Harakat do not count: the server drops them before it measures.
  const letters = [...term.replace(/[\u064B-\u065F\u0670\u0640]/g, '')].length;
  return letters >= SEARCH_MIN && [...term].length <= SEARCH_MAX ? term : null;
}

/** The messages around a result, each once, newest first like the chat itself. */
export function aroundOf(older: Message[], newer: Message[]): Message[] {
  const byId = new Map<string, Message>();
  for (const m of [...older, ...newer]) byId.set(m.id, m);
  return [...byId.values()].sort(byNewest);
}
