import { sizeParts, summarizeBackups } from './logic';
import { parseSettings, DEFAULT_SETTINGS } from './settings';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

it('takes the newest time and adds up the sizes', () => {
  expect(summarizeBackups([])).toBeNull();
  expect(
    summarizeBackups([
      { id: 'a', name: 'a', size: 10, modifiedTime: '2026-12-24T10:00:00Z' },
      { id: 'b', name: 'b', size: 5, modifiedTime: '2026-12-25T10:00:00Z' },
    ]),
  ).toEqual({ lastAt: '2026-12-25T10:00:00Z', bytes: 15 });
});

it('says sizes in KB, MB or GB', () => {
  expect(sizeParts(0)).toEqual({ value: 0, unit: 'kb' });
  expect(sizeParts(10)).toEqual({ value: 1, unit: 'kb' });
  expect(sizeParts(1536 * 1024)).toEqual({ value: 1.5, unit: 'mb' });
  expect(sizeParts(3 * 1024 ** 3)).toEqual({ value: 3, unit: 'gb' });
});

it('falls back to the defaults for missing or broken settings', () => {
  expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
  expect(parseSettings('{oops')).toEqual(DEFAULT_SETTINGS);
  expect(parseSettings('{"email":"a@b.c","wifiOnly":false,"frequency":"hourly"}')).toEqual({
    email: 'a@b.c',
    wifiOnly: false,
    frequency: 'off',
    lastBackupAt: null,
  });
});
