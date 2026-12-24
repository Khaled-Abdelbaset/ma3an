import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { parseRecent, withRecent } from './catalog';

const keyOf = (userId: string) => `ma3an.reactions.recent.${userId}`;

/** The reactions this person used last, kept on this phone only. */
export function useRecentReactions(userId: string) {
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => {
    let stale = false;
    AsyncStorage.getItem(keyOf(userId)).then(
      (stored) => !stale && setRecent(parseRecent(stored)),
      () => {},
    );
    return () => {
      stale = true;
    };
  }, [userId]);

  const used = useCallback(
    (emoji: string) =>
      setRecent((old) => {
        const next = withRecent(old, emoji);
        void AsyncStorage.setItem(keyOf(userId), JSON.stringify(next)).catch(() => {});
        return next;
      }),
    [userId],
  );
  return { recent, used };
}
