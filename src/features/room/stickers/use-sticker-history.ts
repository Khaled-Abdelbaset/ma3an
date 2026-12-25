import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useSyncExternalStore } from 'react';

import {
  EMPTY_HISTORY,
  parseHistory,
  toggleFavorite,
  withRecent,
  type StickerHistory,
} from './history';

// One copy per account, shared by the tray and the make-a-sticker screen: two copies would
// overwrite each other's changes.
const cache = new Map<string, StickerHistory>();
const listeners = new Set<() => void>();

const keyOf = (userId: string) => `stickers:v1:${userId}`;

function set(userId: string, history: StickerHistory) {
  cache.set(userId, history);
  listeners.forEach((listener) => listener());
}

async function load(userId: string): Promise<StickerHistory> {
  const known = cache.get(userId);
  if (known) return known;
  const stored = await AsyncStorage.getItem(keyOf(userId)).catch(() => null);
  // Another caller may have loaded and changed it meanwhile.
  const history = cache.get(userId) ?? parseHistory(stored);
  set(userId, history);
  return history;
}

async function change(userId: string, next: (current: StickerHistory) => StickerHistory) {
  await load(userId);
  const history = next(cache.get(userId) ?? EMPTY_HISTORY);
  set(userId, history);
  await AsyncStorage.setItem(keyOf(userId), JSON.stringify(history)).catch(() => {});
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Recent and favourite stickers, kept on this phone only (no table), per account. */
export function useStickerHistory(userId: string) {
  const history = useSyncExternalStore(subscribe, () => cache.get(userId) ?? EMPTY_HISTORY);

  useEffect(() => {
    void load(userId);
  }, [userId]);

  // Until it is read from the phone it looks empty.
  const loaded = useSyncExternalStore(subscribe, () => cache.has(userId));

  return {
    history,
    loaded,
    used: useCallback((id: string) => void change(userId, (h) => withRecent(h, id)), [userId]),
    toggle: useCallback(
      (id: string) => void change(userId, (h) => toggleFavorite(h, id)),
      [userId],
    ),
  };
}
