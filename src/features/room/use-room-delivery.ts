import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/features/auth/session-provider';

import { markRoomsDelivered, subscribeToIncoming } from './api';

/**
 * Mounted once for the signed-in app: tells my partner their messages reached this phone (the
 * second tick), whichever screen is open. Runs on start, on every reconnection, when the app
 * comes to the front and when a message arrives.
 */
export function useRoomDelivery() {
  const { session } = useSession();
  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // A burst of messages makes one call.
    const mark = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void markRoomsDelivered(), 500);
    };
    mark();
    const unsubscribe = subscribeToIncoming(userId, mark);
    const state = AppState.addEventListener('change', (next) => {
      if (next === 'active') mark();
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
      state.remove();
    };
  }, [userId]);
}
