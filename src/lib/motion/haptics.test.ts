import { createHaptic, FALLBACK_PATTERNS, type HapticsModule } from './haptics';

jest.mock('./settings', () => ({ getMotionPreferences: () => ({ haptics: true, sounds: true }) }));

function fakeModule(): HapticsModule & { calls: unknown[][] } {
  const calls: unknown[][] = [];
  return {
    calls,
    impactAsync: jest.fn(async (style) => void calls.push(['impact', style])),
    notificationAsync: jest.fn(async (type) => void calls.push(['notification', type])),
    ImpactFeedbackStyle: { Light: 'light', Heavy: 'heavy' },
    NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
  };
}

describe('haptic facade', () => {
  it('uses expo-haptics when present', () => {
    const mod = fakeModule();
    const vibrate = jest.fn();
    const h = createHaptic({ loadModule: () => mod, vibrate, isEnabled: () => true });
    h.tap();
    h.heavy();
    h.success();
    h.warning();
    expect(mod.calls).toEqual([
      ['impact', 'light'],
      ['impact', 'heavy'],
      ['notification', 'success'],
      ['notification', 'warning'],
    ]);
    expect(vibrate).not.toHaveBeenCalled();
    expect(h.isNative()).toBe(true);
  });

  it('falls back to Vibration when the module is missing (old dev build)', () => {
    const vibrate = jest.fn();
    const h = createHaptic({ loadModule: () => null, vibrate, isEnabled: () => true });
    h.tap();
    h.heavy();
    h.success();
    expect(vibrate.mock.calls).toEqual([
      [FALLBACK_PATTERNS.tap],
      [FALLBACK_PATTERNS.heavy],
      [FALLBACK_PATTERNS.success],
    ]);
    expect(h.isNative()).toBe(false);
  });

  it('falls back when requiring the module throws, and only tries once', () => {
    const vibrate = jest.fn();
    const loadModule = jest.fn(() => {
      throw new Error('Cannot find native module ExpoHaptics');
    });
    const h = createHaptic({ loadModule, vibrate, isEnabled: () => true });
    h.tap();
    h.tap();
    expect(vibrate).toHaveBeenCalledTimes(2);
    expect(loadModule).toHaveBeenCalledTimes(1);
  });

  it('vibrates when a native call fails', async () => {
    const mod = fakeModule();
    mod.impactAsync = jest.fn(async () => {
      throw new Error('no motor');
    });
    const vibrate = jest.fn();
    createHaptic({ loadModule: () => mod, vibrate, isEnabled: () => true }).tap();
    await Promise.resolve();
    await Promise.resolve();
    expect(vibrate).toHaveBeenCalledWith(FALLBACK_PATTERNS.tap);
  });

  it('does nothing when the person turned haptics off', () => {
    const mod = fakeModule();
    const vibrate = jest.fn();
    const h = createHaptic({ loadModule: () => mod, vibrate, isEnabled: () => false });
    h.tap();
    h.success();
    expect(mod.calls).toEqual([]);
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('never throws when there is no vibrator either', () => {
    const h = createHaptic({
      loadModule: () => null,
      vibrate: () => {
        throw new Error('no vibrator');
      },
      isEnabled: () => true,
    });
    expect(() => h.warning()).not.toThrow();
  });
});
