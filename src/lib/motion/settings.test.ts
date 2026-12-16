import AsyncStorage from '@react-native-async-storage/async-storage';

import { MOTION_PREFERENCES_KEY } from './preferences';
import {
  getMotionPreferences,
  loadMotionPreferences,
  resetMotionPreferencesForTests,
  setMotionPreferences,
} from './settings';

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(async (k: string) => store.get(k) ?? null),
      setItem: jest.fn(async (k: string, v: string) => void store.set(k, v)),
      __store: store,
    },
  };
});

const storage = AsyncStorage as unknown as { __store: Map<string, string> };

beforeEach(() => {
  storage.__store.clear();
  resetMotionPreferencesForTests();
});

describe('motion settings store', () => {
  it('defaults to haptics on, sounds off', () => {
    expect(getMotionPreferences()).toEqual({ haptics: true, sounds: false });
  });
  it('loads the saved value', async () => {
    storage.__store.set(MOTION_PREFERENCES_KEY, '{"haptics":false,"sounds":true}');
    await loadMotionPreferences();
    expect(getMotionPreferences()).toEqual({ haptics: false, sounds: true });
  });
  it('applies a change at once and saves it', async () => {
    const done = setMotionPreferences({ haptics: false });
    expect(getMotionPreferences().haptics).toBe(false);
    await done;
    expect(storage.__store.get(MOTION_PREFERENCES_KEY)).toBe('{"haptics":false,"sounds":false}');
  });
  it('keeps a change made before the saved value was read', async () => {
    storage.__store.set(MOTION_PREFERENCES_KEY, '{"haptics":true,"sounds":true}');
    getMotionPreferences(); // starts the read
    await setMotionPreferences({ sounds: false });
    await loadMotionPreferences();
    expect(getMotionPreferences().sounds).toBe(false);
  });
});
