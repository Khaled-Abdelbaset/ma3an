import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

import { addColor, parseColors } from './palette';

const keyOf = (userId: string) => `board:colors:v1:${userId}`;

/** The colours I picked myself, kept on this phone. */
export function useSavedColors(userId: string) {
  const [colors, setColors] = useState<string[]>([]);

  useEffect(() => {
    if (!userId) return;
    let current = true;
    void AsyncStorage.getItem(keyOf(userId))
      .then((raw) => current && setColors(parseColors(raw)))
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [userId]);

  function save(hex: string) {
    const next = addColor(colors, hex);
    setColors(next);
    // Unsaved colours still work until the board is closed.
    void AsyncStorage.setItem(keyOf(userId), JSON.stringify(next)).catch(() => {});
  }

  return { colors, save };
}
