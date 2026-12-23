/** Recent and favourite sticker ids. Pure list rules; `use-sticker-history.ts` stores them. */
export type StickerHistory = { recent: string[]; favorites: string[] };

export const RECENT_MAX = 24;
export const EMPTY_HISTORY: StickerHistory = { recent: [], favorites: [] };

/** The sticker just sent moves to the front; the list keeps the newest `RECENT_MAX`. */
export function withRecent(history: StickerHistory, id: string): StickerHistory {
  const recent = [id, ...history.recent.filter((other) => other !== id)].slice(0, RECENT_MAX);
  return { ...history, recent };
}

export function toggleFavorite(history: StickerHistory, id: string): StickerHistory {
  const favorites = history.favorites.includes(id)
    ? history.favorites.filter((other) => other !== id)
    : [id, ...history.favorites];
  return { ...history, favorites };
}

const ids = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];

/** The stored text back to a history; anything unreadable is an empty one. */
export function parseHistory(stored: string | null): StickerHistory {
  if (!stored) return EMPTY_HISTORY;
  try {
    const value = JSON.parse(stored) as Partial<StickerHistory> | null;
    return { recent: ids(value?.recent).slice(0, RECENT_MAX), favorites: ids(value?.favorites) };
  } catch {
    return EMPTY_HISTORY;
  }
}
