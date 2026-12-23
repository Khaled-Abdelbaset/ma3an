import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * When each person last used their unlocked Room, on this phone. Kept on disk so that closing
 * the app and coming straight back does not ask again; five minutes later it does. It holds a
 * time only, never the answer.
 */
const PREFIX = 'room-lock:';
/** Touches come many times a second; the disk needs far fewer. */
const WRITE_EVERY_MS = 5000;

const memory = new Map<string, number>();
const written = new Map<string, number>();

const keyOf = (userId: string, spaceId: string) => `${PREFIX}${userId}:${spaceId}`;

export function lastUsed(userId: string, spaceId: string): number | null {
  return memory.get(keyOf(userId, spaceId)) ?? null;
}

/** Reads the saved time once, after a restart. */
export async function loadLastUsed(userId: string, spaceId: string): Promise<number | null> {
  const key = keyOf(userId, spaceId);
  if (!memory.has(key)) {
    try {
      const saved = Number(await AsyncStorage.getItem(key));
      if (saved > 0 && !memory.has(key)) memory.set(key, saved);
    } catch {
      // Unreadable: the Room asks again.
    }
  }
  return memory.get(key) ?? null;
}

const listeners = new Set<() => void>();

/** Lets every open gate hear of an unlock, wherever it happened. Returns the unsubscribe. */
export function onUnlock(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The answer was just proved (or chosen): open every gate of this Room. */
export function unlock(userId: string, spaceId: string) {
  markUsed(userId, spaceId);
  listeners.forEach((listener) => listener());
}

export function markUsed(userId: string, spaceId: string, now: number = Date.now()) {
  const key = keyOf(userId, spaceId);
  memory.set(key, now);
  if (now - (written.get(key) ?? 0) < WRITE_EVERY_MS) return;
  written.set(key, now);
  AsyncStorage.setItem(key, String(now)).catch(() => {});
}

/** On sign-out: the next sign-in answers again. */
export async function forgetUnlocks(): Promise<void> {
  memory.clear();
  written.clear();
  try {
    const keys = await AsyncStorage.getAllKeys();
    const mine = keys.filter((key) => key.startsWith(PREFIX));
    await Promise.all(mine.map((key) => AsyncStorage.removeItem(key)));
  } catch {
    // The saved times run out on their own within five minutes.
  }
}
