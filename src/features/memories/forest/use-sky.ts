import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { minuteOfDay, skyAt, type Sky } from './sky';

/** The sky now, moving on every minute and when the app comes back to the front. */
export function useSky(): Sky {
  const [minute, setMinute] = useState(() => minuteOfDay(new Date()));
  useEffect(() => {
    const refresh = () => setMinute(minuteOfDay(new Date()));
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    const interval = setInterval(refresh, 60_000);
    return () => {
      subscription.remove();
      clearInterval(interval);
    };
  }, []);
  return useMemo(() => skyAt(minute), [minute]);
}
