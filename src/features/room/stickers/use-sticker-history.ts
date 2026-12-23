import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import {
  EMPTY_HISTORY,
  parseHistory,
  toggleFavorite,
  withRecent,
  type StickerHistory,
} from './history';

/** Kept on this phone only (no table), per account so two people do not share one phone's list. */
export function useStickerHistory(userId: string) {
  const key = `stickers:v1:${userId}`;
  const [history, setHistory] = useState<StickerHistory>(EMPTY_HISTORY);

  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(key)
      .then((stored) => {
        if (live) setHistory(parseHistory(stored));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [key]);

  const change = useCallback(
    (next: (current: StickerHistory) => StickerHistory) => {
      setHistory((current) => {
        const updated = next(current);
        AsyncStorage.setItem(key, JSON.stringify(updated)).catch(() => {});
        return updated;
      });
    },
    [key],
  );

  return {
    history,
    used: useCallback((id: string) => change((h) => withRecent(h, id)), [change]),
    toggle: useCallback((id: string) => change((h) => toggleFavorite(h, id)), [change]),
  };
}
