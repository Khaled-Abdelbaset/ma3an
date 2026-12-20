import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { focusManager, keepPreviousData, onlineManager, QueryClient } from '@tanstack/react-query';
import type { Persister } from '@tanstack/react-query-persist-client';
import { AppState, type AppStateStatus } from 'react-native';

import { isOnline, subscribeOnline } from './connectivity';
import { fitToSize, isPersistedClient, pruneExpired, selectForDisk } from './disk';
import { MAX_PERSIST_AGE } from './policy';
import { shouldRetryQuery } from './retry';

/** The one AsyncStorage key of the disk copy (the session token has its own). */
export const PERSIST_KEY = 'ma3an.query-cache.v1';

type Storage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

/**
 * A client with the app's defaults. Queries and mutations use `networkMode: 'always'`: with no
 * native network module we cannot know the phone is offline before trying, so a request is
 * always attempted and fails fast (the fetch wrapper in `connectivity.ts` then flips the app
 * to offline). Reads retry twice; a mutation never retries (a tap must not be replayed).
 */
export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        networkMode: 'always',
        retry: (count: number, error: Error) => shouldRetryQuery(count, error, !isOnline()),
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
        refetchOnReconnect: true,
        refetchOnWindowFocus: true,
        // Always show what we have, then check (stale-while-revalidate).
        placeholderData: keepPreviousData,
      },
      mutations: { networkMode: 'always', retry: 0 },
    },
  });
}

/** The disk copy: allowlist on the way out, expiry on the way in. */
export function createAppPersister(storage: Storage = AsyncStorage): Persister {
  const inner = createAsyncStoragePersister({
    storage,
    key: PERSIST_KEY,
    throttleTime: 2000,
    serialize: (client) => {
      const { text, dropped } = fitToSize(selectForDisk(client));
      // Kinds and sizes only: a cached payload never goes into a log.
      if (dropped.length > 0)
        console.warn(`[cache] over the size limit, dropped: ${dropped.join(',')}`);
      return text;
    },
    deserialize: (text) => {
      const parsed: unknown = JSON.parse(text);
      if (!isPersistedClient(parsed)) throw new Error('unreadable cache shape');
      return pruneExpired(parsed);
    },
  });
  // After the copy is removed (sign-out, account change) a late write must not bring it back.
  let closed = false;
  return {
    persistClient: (client) => (closed ? undefined : inner.persistClient(client)),
    // A copy that cannot be read (bad JSON, wrong shape, storage error) is discarded, not retried.
    restoreClient: async () => {
      try {
        return await inner.restoreClient();
      } catch (error) {
        console.warn(
          `[cache] disk copy discarded: ${error instanceof Error ? error.name : 'error'}`,
        );
        await Promise.resolve(inner.removeClient()).catch(() => undefined);
        return undefined;
      }
    },
    removeClient: () => {
      closed = true;
      return inner.removeClient();
    },
  };
}

export const PERSIST_OPTIONS = { maxAge: MAX_PERSIST_AGE } as const;

/**
 * TanStack's focus and reconnect refetching do nothing in React Native until they are wired:
 *  - focus: the app being in the foreground (`AppState` "active") is "focused";
 *  - online: the app's own inferred state (`connectivity.ts`: offline after a network-type fetch
 *    failure, online again on the next answer, the offline probe or the foreground).
 * Returns a function that unwires both.
 */
export function setupQueryManagers(): () => void {
  focusManager.setEventListener((handleFocus) => {
    const subscription = AppState.addEventListener('change', (status: AppStateStatus) => {
      handleFocus(status === 'active');
    });
    return () => subscription.remove();
  });
  onlineManager.setEventListener((setOnline) => subscribeOnline(() => setOnline(isOnline())));
  return () => {
    focusManager.setEventListener(() => () => undefined);
    onlineManager.setEventListener(() => () => undefined);
  };
}

type ActiveCache = { client: QueryClient; persister: Persister };
let active: ActiveCache | null = null;

/** The provider registers the cache that is live, so sign-out can empty it from outside React. */
export function setActiveCache(cache: ActiveCache | null) {
  active = cache;
}

/**
 * Empties the in-memory cache and the copy on disk. Called at sign-out before the network call
 * (a failed request must not leave someone's data behind) and when the signed-in user changes.
 */
export async function clearQueryCache(
  cache: ActiveCache | null = active,
  storage: Storage = AsyncStorage,
): Promise<void> {
  cache?.client.clear();
  try {
    await cache?.persister.removeClient();
  } catch {
    // The key is removed directly below.
  }
  try {
    await storage.removeItem(PERSIST_KEY);
  } catch {
    // Nothing more can be done; the buster rejects a stranger's copy on the next start anyway.
  }
}
