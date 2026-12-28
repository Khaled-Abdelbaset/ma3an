import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { WarmColors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useMotion } from '@/lib/motion';

/** The warm evening colours for the current theme (docs/REDESIGN.md). */
export function useWarm() {
  return WarmColors[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

/** True while an endless animation may run: motion is allowed and the app is in front. */
export function useAmbient(): boolean {
  const { policy } = useMotion();
  const [active, setActive] = useState(true);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => sub.remove();
  }, []);
  return policy.loops && active;
}
