import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { isOnline, subscribeOnline } from '@/lib/query/connectivity';

import { flush, restore } from './outbox';

/** A "too many messages" answer brings no reconnection, so waiting ones are also retried. */
const RETRY_MS = 30_000;

/**
 * Mounted once for the signed-in app (MS8): sends what waits, whichever screen is open, on start,
 * on reconnection, when the app comes to the front and every half minute.
 */
export function useMessageOutbox() {
  const userId = useSession().session?.user.id;
  const client = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    void restore(client, userId);
    const again = () => void flush(client, userId);
    const unsubscribe = subscribeOnline(() => {
      if (isOnline()) again();
    });
    const state = AppState.addEventListener('change', (next) => {
      if (next === 'active') again();
    });
    const timer = setInterval(again, RETRY_MS);
    return () => {
      unsubscribe();
      state.remove();
      clearInterval(timer);
    };
  }, [client, userId]);
}
