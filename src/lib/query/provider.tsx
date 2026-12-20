import { useIsRestoring } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import Constants from 'expo-constants';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/features/auth/session-provider';

import { cacheBuster } from './buster';
import { isOnline, probeConnection, watchOffline } from './connectivity';
import {
  PERSIST_OPTIONS,
  clearQueryCache,
  createAppPersister,
  createAppQueryClient,
  setActiveCache,
  setupQueryManagers,
} from './client';

/**
 * The data cache for the signed-in person. One client per user id: another account never shares
 * memory with the previous one, and the disk copy carries a buster (app version + user id), so
 * a stranger's copy is dropped instead of read. Renders nothing until the session is known.
 */
export function AppQueryProvider({ children }: { children: ReactNode }) {
  const { session, loading } = useSession();
  const userId = session?.user.id ?? null;
  const cache = useMemo(
    () => ({ client: createAppQueryClient(), persister: createAppPersister() }),
    // A new cache per account; token refreshes keep the same id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userId],
  );
  const previous = useRef<{ userId: string | null; cache: typeof cache } | null>(null);

  useEffect(() => {
    setActiveCache(cache);
    return () => setActiveCache(null);
  }, [cache]);

  // The account changed or the session ended: nothing of the old one may stay on the phone.
  useEffect(() => {
    const before = previous.current;
    previous.current = { userId, cache };
    if (before && before.userId !== userId) void clearQueryCache(before.cache);
  }, [userId, cache]);

  useEffect(() => setupQueryManagers(), []);

  // While offline, ask the server now and then whether the network is back. When it is, every
  // screen's data is refetched (Realtime does not replay what was missed meanwhile).
  const client = cache.client;
  useEffect(() => {
    const health = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/auth/v1/health`;
    const stop = watchOffline(() => probeConnection(health), {
      onReconnect: () => void client.invalidateQueries({ refetchType: 'active' }),
    });
    const foreground = AppState.addEventListener('change', (status) => {
      if (status === 'active' && !isOnline()) void probeConnection(health);
    });
    return () => {
      stop();
      foreground.remove();
    };
  }, [client]);

  if (loading) return null;

  return (
    <PersistQueryClientProvider
      key={userId ?? 'anon'}
      client={cache.client}
      persistOptions={{
        persister: cache.persister,
        maxAge: PERSIST_OPTIONS.maxAge,
        buster: cacheBuster(Constants.expoConfig?.version ?? '0', userId),
      }}
    >
      {children}
    </PersistQueryClientProvider>
  );
}

/** True while the disk copy is being read: the splash stays up so screens open with data. */
export function useCacheRestoring(): boolean {
  return useIsRestoring();
}
