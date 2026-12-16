import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { parseCollapsedChoices, type CollapsedChoices } from './home-groups';
import type { SpaceType } from './types';

const KEY = 'ma3an.home.collapsed';

/** Which home groups the person folded or opened, remembered on this phone. */
export function useHomeCollapsed() {
  const [choices, setChoices] = useState<CollapsedChoices>({});

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(KEY)
      .then((raw) => alive && setChoices(parseCollapsedChoices(raw)))
      .catch(() => {
        // Storage unreadable: groups use their defaults.
      });
    return () => {
      alive = false;
    };
  }, []);

  const set = useCallback((type: SpaceType, collapsed: boolean) => {
    setChoices((current) => {
      const next = { ...current, [type]: collapsed };
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  return { choices, set };
}
