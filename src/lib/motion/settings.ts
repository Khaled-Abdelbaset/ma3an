import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import {
  DEFAULT_MOTION_PREFERENCES,
  MOTION_PREFERENCES_KEY,
  parseMotionPreferences,
  serializeMotionPreferences,
  type MotionPreferences,
} from './preferences';

/**
 * The haptics and sounds switches as a tiny store, so the (non-React) haptic and sound facades
 * and the settings screen read the same value. Saved on the device like the theme choice, applied
 * at once. The saved value is read the first time anything asks for it; until then the defaults
 * hold (haptics on, sounds off).
 */
let current: MotionPreferences = DEFAULT_MOTION_PREFERENCES;
let loading: Promise<void> | null = null;
let touched = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

/** Reads the saved switches once. A choice made before the read finishes wins over the old value. */
export function loadMotionPreferences(): Promise<void> {
  if (!loading) {
    loading = AsyncStorage.getItem(MOTION_PREFERENCES_KEY)
      .then((saved) => {
        if (touched) return;
        current = parseMotionPreferences(saved);
        emit();
      })
      .catch(() => {});
  }
  return loading;
}

export function getMotionPreferences(): MotionPreferences {
  void loadMotionPreferences();
  return current;
}

export async function setMotionPreferences(patch: Partial<MotionPreferences>): Promise<void> {
  touched = true;
  current = { ...current, ...patch };
  emit();
  try {
    await AsyncStorage.setItem(MOTION_PREFERENCES_KEY, serializeMotionPreferences(current));
  } catch {
    // Not saved: the choice still holds for this run.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void loadMotionPreferences();
  return () => {
    listeners.delete(listener);
  };
}

/** `{ haptics, sounds, setHaptics, setSounds }` for the settings screen. */
export function useMotionPreferences() {
  const prefs = useSyncExternalStore(
    subscribe,
    () => current,
    () => DEFAULT_MOTION_PREFERENCES,
  );
  return {
    ...prefs,
    setHaptics: (on: boolean) => setMotionPreferences({ haptics: on }),
    setSounds: (on: boolean) => setMotionPreferences({ sounds: on }),
  };
}

/** For tests only: back to the defaults, nothing loaded. */
export function resetMotionPreferencesForTests() {
  current = DEFAULT_MOTION_PREFERENCES;
  loading = null;
  touched = false;
  listeners.clear();
}
