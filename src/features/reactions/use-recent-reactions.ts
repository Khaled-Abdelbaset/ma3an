import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useSyncExternalStore } from 'react';

import { parseRecent, withRecent } from './catalog';

// One copy per account, shared by the reaction sheet and the chat's emoji tab: two copies would
// overwrite each other's changes.
const cache = new Map<string, string[]>();
const listeners = new Set<() => void>();
const NONE: string[] = [];

const keyOf = (userId: string) => `ma3an.reactions.recent.${userId}`;

function set(userId: string, recent: string[]) {
  cache.set(userId, recent);
  listeners.forEach((listener) => listener());
}

async function load(userId: string): Promise<string[]> {
  const known = cache.get(userId);
  if (known) return known;
  const stored = await AsyncStorage.getItem(keyOf(userId)).catch(() => null);
  // Another caller may have loaded and changed it meanwhile.
  const recent = cache.get(userId) ?? parseRecent(stored);
  set(userId, recent);
  return recent;
}

async function use(userId: string, emoji: string) {
  const next = withRecent(await load(userId), emoji);
  set(userId, next);
  await AsyncStorage.setItem(keyOf(userId), JSON.stringify(next)).catch(() => {});
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The emojis this person used last, to react or to type, kept on this phone only. */
export function useRecentReactions(userId: string) {
  const recent = useSyncExternalStore(subscribe, () => cache.get(userId) ?? NONE);
  // Until it is read from the phone it looks empty.
  const loaded = useSyncExternalStore(subscribe, () => cache.has(userId));
  useEffect(() => {
    void load(userId);
  }, [userId]);
  const used = useCallback((emoji: string) => void use(userId, emoji), [userId]);
  return { recent, loaded, used };
}
