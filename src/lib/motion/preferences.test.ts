import {
  DEFAULT_MOTION_PREFERENCES,
  parseMotionPreferences,
  serializeMotionPreferences,
} from './preferences';

describe('motion preferences', () => {
  it('start with haptics on and sounds off', () => {
    expect(DEFAULT_MOTION_PREFERENCES).toEqual({ haptics: true, sounds: false });
  });
  it('fall back to the defaults for missing or broken values', () => {
    expect(parseMotionPreferences(null)).toEqual(DEFAULT_MOTION_PREFERENCES);
    expect(parseMotionPreferences('not json')).toEqual(DEFAULT_MOTION_PREFERENCES);
    expect(parseMotionPreferences('[1]')).toEqual(DEFAULT_MOTION_PREFERENCES);
    expect(parseMotionPreferences('7')).toEqual(DEFAULT_MOTION_PREFERENCES);
  });
  it('checks each field on its own', () => {
    expect(parseMotionPreferences('{"haptics":false,"sounds":"yes"}')).toEqual({
      haptics: false,
      sounds: false,
    });
    expect(parseMotionPreferences('{"sounds":true}')).toEqual({ haptics: true, sounds: true });
  });
  it('round-trips', () => {
    const prefs = { haptics: false, sounds: true };
    expect(parseMotionPreferences(serializeMotionPreferences(prefs))).toEqual(prefs);
  });
});
