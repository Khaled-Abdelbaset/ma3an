import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { parseSectionChoices, type SectionChoices } from './section-list';

const keyFor = (spaceId: string) => `ma3an.space.sections.${spaceId}`;

/** Which sections of one space the person folded or opened, remembered on this phone. */
export function useSectionChoices(spaceId: string) {
  const [choices, setChoices] = useState<SectionChoices>({});

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(keyFor(spaceId))
      .then((raw) => alive && setChoices(parseSectionChoices(raw)))
      .catch(() => {
        // Storage unreadable: sections use their defaults.
      });
    return () => {
      alive = false;
    };
  }, [spaceId]);

  const set = useCallback(
    (sectionId: string, collapsed: boolean) => {
      setChoices((current) => {
        const next = { ...current, [sectionId]: collapsed };
        AsyncStorage.setItem(keyFor(spaceId), JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    [spaceId],
  );

  return { choices, set };
}
