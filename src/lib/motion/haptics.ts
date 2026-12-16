import { Vibration } from 'react-native';

import { FALLBACK_PATTERNS, type HapticKind } from './haptic-patterns';
import { getMotionPreferences } from './settings';

export { FALLBACK_PATTERNS, type HapticKind };

/** The part of `expo-haptics` the facade uses. */
export type HapticsModule = {
  impactAsync: (style: unknown) => Promise<void>;
  notificationAsync: (type: unknown) => Promise<void>;
  ImpactFeedbackStyle: { Light: unknown; Heavy: unknown };
  NotificationFeedbackType: { Success: unknown; Warning: unknown };
};

export type HapticsDeps = {
  /** Returns the native module, or null when the build does not have it. */
  loadModule: () => HapticsModule | null;
  vibrate: (pattern: number | number[]) => void;
  isEnabled: () => boolean;
};

export type Haptic = Record<HapticKind, () => void> & {
  /** True when the real haptics module is present (false: falling back to `Vibration`). */
  isNative: () => boolean;
};

/**
 * Builds the facade. Never throws and never returns a promise to wait for: feedback is fire and
 * forget. When the module is missing, or a native call fails, it falls back to `Vibration`.
 * When the person switched haptics off, it does nothing at all.
 */
export function createHaptic(deps: HapticsDeps): Haptic {
  let mod: HapticsModule | null | undefined;
  const native = () => {
    if (mod === undefined) {
      try {
        mod = deps.loadModule();
      } catch {
        mod = null;
      }
    }
    return mod;
  };

  const fire = (kind: HapticKind) => {
    if (!deps.isEnabled()) return;
    const m = native();
    if (m) {
      try {
        const done =
          kind === 'success'
            ? m.notificationAsync(m.NotificationFeedbackType.Success)
            : kind === 'warning'
              ? m.notificationAsync(m.NotificationFeedbackType.Warning)
              : m.impactAsync(
                  kind === 'heavy' ? m.ImpactFeedbackStyle.Heavy : m.ImpactFeedbackStyle.Light,
                );
        Promise.resolve(done).catch(() => deps.vibrate(FALLBACK_PATTERNS[kind]));
        return;
      } catch {
        // Fall through to the vibration motor.
      }
    }
    try {
      deps.vibrate(FALLBACK_PATTERNS[kind]);
    } catch {
      // No vibrator: nothing to do.
    }
  };

  return {
    tap: () => fire('tap'),
    success: () => fire('success'),
    heavy: () => fire('heavy'),
    warning: () => fire('warning'),
    isNative: () => native() !== null,
  };
}

/**
 * Haptic feedback for the whole app: `haptic.tap()`, `.success()`, `.heavy()`, `.warning()`.
 * The `expo-haptics` module is required lazily on first use inside a try, so a dev build made
 * before it was added keeps working (it vibrates instead).
 */
export const haptic: Haptic = createHaptic({
  loadModule: () => {
    // Lazy on purpose: a static import would crash a build that lacks the native module.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-haptics') as HapticsModule;
  },
  vibrate: (pattern) => Vibration.vibrate(pattern),
  isEnabled: () => getMotionPreferences().haptics,
});
