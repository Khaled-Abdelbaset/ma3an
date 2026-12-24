/**
 * MA3-322 (ROOM_PLAN §9): one right answer keeps the Room open until the next 9:00 on the
 * phone's clock, also after the app was closed. Saved per person and Room: the time it ends and
 * which lock was answered (its question and when it last changed), never the answer.
 *
 * This guards the app's screens only. The database decides who may read a Room at all.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'ma3an.room-unlocks.v1';
/** A day is 25 hours long when the clocks go back. */
const LONGEST_MS = 25 * 60 * 60 * 1000;

/**
 * What the answer was given to. `changedAt` is left out by whoever has just set a new lock: the
 * database stamps it, so it is taken from the next read.
 */
export type AnsweredLock = { question: string; hasTime: boolean; changedAt?: string | null };

type Unlock = AnsweredLock & { changedAt: string | null; at: number; until: number };

type Storage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<unknown>;
  removeItem: (key: string) => Promise<unknown>;
};

export function nextNine(now: number): number {
  const day = new Date(now);
  const nine = (ahead: number) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate() + ahead, 9).getTime();
  return nine(0) > now ? nine(0) : nine(1);
}

/** Further away than a day can be means the clock was turned back: ask again. */
export function isStillOpen(until: number, now: number): boolean {
  return now < until && until - now <= LONGEST_MS;
}

function readSaved(text: string | null): [string, Unlock][] {
  try {
    const saved: unknown = JSON.parse(text ?? '{}');
    return Object.entries(saved as Record<string, Partial<Unlock>>).filter(
      (entry): entry is [string, Unlock] =>
        typeof entry[1]?.at === 'number' &&
        typeof entry[1].until === 'number' &&
        typeof entry[1].question === 'string' &&
        typeof entry[1].hasTime === 'boolean' &&
        (entry[1].changedAt === null || typeof entry[1].changedAt === 'string'),
    );
  } catch {
    return [];
  }
}

export function createUnlocks(storage: Storage) {
  const open = new Map<string, Unlock>();
  const listeners = new Set<() => void>();
  /** Rooms forgotten while the storage was still being read. */
  const forgotten = new Set<string>();
  let loaded = false;
  let cleared = false;
  let loading: Promise<void> | null = null;

  const keyOf = (userId: string, spaceId: string) => `${userId}:${spaceId}`;
  const tell = () => listeners.forEach((listener) => listener());

  function save() {
    // Before the read finishes, writing would drop what is on disk.
    if (!loaded) return;
    storage.setItem(KEY, JSON.stringify(Object.fromEntries(open))).catch(() => undefined);
  }

  function remove(key: string) {
    if (!loaded) forgotten.add(key);
    if (!open.delete(key)) return save();
    save();
    tell();
  }

  return {
    /** Reads what was saved, once. Until then nothing counts as open. */
    load(): Promise<void> {
      loading ??= storage
        .getItem(KEY)
        .catch(() => null)
        .then((text) => {
          if (!cleared) {
            for (const [key, unlock] of readSaved(text)) {
              if (!open.has(key) && !forgotten.has(key)) open.set(key, unlock);
            }
          }
          loaded = true;
          if (!cleared) save();
          tell();
        });
      return loading;
    },

    isLoaded: () => loaded,

    isOpen(userId: string, spaceId: string, now = Date.now()): boolean {
      const unlock = open.get(keyOf(userId, spaceId));
      return !!unlock && isStillOpen(unlock.until, now);
    },

    openUntil: (userId: string, spaceId: string): number | null =>
      open.get(keyOf(userId, spaceId))?.until ?? null,

    /** For `useSyncExternalStore`: called whenever something opens or shuts. */
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    /** The answer was just proved (or chosen). */
    unlock(userId: string, spaceId: string, lock: AnsweredLock, now = Date.now()) {
      const { question, hasTime, changedAt = null } = lock;
      open.set(keyOf(userId, spaceId), {
        question,
        hasTime,
        changedAt,
        at: now,
        until: nextNine(now),
      });
      save();
      tell();
    },

    /** The Room's lock as read at `seenAt`: another one than was answered asks again. */
    dropIfChanged(userId: string, spaceId: string, lock: AnsweredLock, seenAt: number) {
      const key = keyOf(userId, spaceId);
      const unlock = open.get(key);
      if (!unlock || seenAt <= unlock.at) return;
      const { question, hasTime, changedAt = null } = lock;
      const moved = !!unlock.changedAt && !!changedAt && unlock.changedAt !== changedAt;
      if (moved || unlock.question !== question || unlock.hasTime !== hasTime) return remove(key);
      if (!unlock.changedAt && changedAt) {
        open.set(key, { ...unlock, changedAt });
        save();
      }
    },

    /** I left this Room. */
    forget(userId: string, spaceId: string) {
      remove(keyOf(userId, spaceId));
    },

    /** Shuts whatever has run out. */
    expire(now = Date.now()) {
      const over = [...open].filter(([, unlock]) => !isStillOpen(unlock.until, now));
      if (over.length === 0) return;
      for (const [key] of over) open.delete(key);
      save();
      tell();
    },

    /** Sign-out: nothing stays open, in memory or on disk. */
    async clear() {
      cleared = true;
      loaded = true;
      open.clear();
      tell();
      await storage.removeItem(KEY).catch(() => undefined);
    },
  };
}

export const unlocks = createUnlocks(AsyncStorage);
