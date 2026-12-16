/** Pure logic for the two motion switches (storage and React live in `settings.ts`). */

export type MotionPreferences = {
  /** Haptic feedback (and the vibration fallback). On by default. */
  haptics: boolean;
  /** Short UI sounds. Off by default; nudges and alarms follow their own settings. */
  sounds: boolean;
};

export const DEFAULT_MOTION_PREFERENCES: MotionPreferences = { haptics: true, sounds: false };

export const MOTION_PREFERENCES_KEY = 'ma3an.motion';

/** A stored value that is missing or broken gives the defaults; each field is checked alone. */
export function parseMotionPreferences(raw: unknown): MotionPreferences {
  let value: unknown = raw;
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw);
    } catch {
      return DEFAULT_MOTION_PREFERENCES;
    }
  }
  if (typeof value !== 'object' || value === null) return DEFAULT_MOTION_PREFERENCES;
  const { haptics, sounds } = value as Record<string, unknown>;
  return {
    haptics: typeof haptics === 'boolean' ? haptics : DEFAULT_MOTION_PREFERENCES.haptics,
    sounds: typeof sounds === 'boolean' ? sounds : DEFAULT_MOTION_PREFERENCES.sounds,
  };
}

export function serializeMotionPreferences(prefs: MotionPreferences): string {
  return JSON.stringify({ haptics: prefs.haptics, sounds: prefs.sounds });
}
