import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * A small list on the phone's disk, one per queue and account, for writes that wait for the
 * network (MS8). Changes run one after another, so two of them cannot overwrite each other.
 * Every queue's key starts with `PREFIX`, so sign-out can remove them all.
 */
const PREFIX = 'ma3an.queue.';

type Storage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

let chain: Promise<unknown> = Promise.resolve();

/** Storage errors are swallowed: the copy in memory still sends while the app runs. */
function inTurn<T>(work: () => Promise<T>, fallback: T): Promise<T> {
  const next = chain.then(work).catch(() => fallback);
  chain = next;
  return next;
}

export function createOfflineQueue<T extends { id: string }>(
  name: string,
  storage: Storage = AsyncStorage,
) {
  const key = (userId: string) => `${PREFIX}${name}.${userId}`;

  async function read(userId: string): Promise<T[]> {
    const text = await storage.getItem(key(userId));
    const parsed: unknown = text ? JSON.parse(text) : [];
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  }

  async function write(userId: string, items: T[]) {
    if (items.length === 0) await storage.removeItem(key(userId));
    else await storage.setItem(key(userId), JSON.stringify(items));
  }

  return {
    /** Oldest first. */
    list: (userId: string) => inTurn(() => read(userId), [] as T[]),
    /** Replaces the item with the same id, keeping its place, or adds it at the end. */
    put: (userId: string, item: T) =>
      inTurn(async () => {
        const items = await read(userId);
        const at = items.findIndex((i) => i.id === item.id);
        if (at === -1) items.push(item);
        else items[at] = item;
        await write(userId, items);
      }, undefined),
    remove: (userId: string, id: string) =>
      inTurn(async () => {
        await write(
          userId,
          (await read(userId)).filter((i) => i.id !== id),
        );
      }, undefined),
  };
}

/** Sign-out: nothing waiting to be sent stays on the phone for the next account. */
export function clearOfflineQueues(): Promise<void> {
  return inTurn(async () => {
    const keys = await AsyncStorage.getAllKeys();
    await Promise.all(
      keys.filter((k) => k.startsWith(PREFIX)).map((k) => AsyncStorage.removeItem(k)),
    );
  }, undefined);
}
