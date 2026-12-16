import { useEffect, useSyncExternalStore } from 'react';

import { loadTimeFormat } from '@/features/reminders/time-format-store';
import {
  currentClock,
  getTimeFormatPreference,
  subscribeTimeFormat,
  type ClockFormat,
  type TimeFormatPreference,
} from '@/lib/time-format';

let loaded = false;

/** The 12h/24h choice and the clock it resolves to; re-renders when the choice changes. */
export function useTimeFormat(): { preference: TimeFormatPreference; clock: ClockFormat } {
  const preference = useSyncExternalStore(subscribeTimeFormat, getTimeFormatPreference);
  useEffect(() => {
    if (loaded) return;
    loaded = true;
    loadTimeFormat();
  }, []);
  return { preference, clock: currentClock() };
}
