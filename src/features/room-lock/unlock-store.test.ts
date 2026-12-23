import AsyncStorage from '@react-native-async-storage/async-storage';

import { forgetUnlocks, lastUsed, loadLastUsed, markUsed, onUnlock, unlock } from './unlock-store';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

beforeEach(async () => {
  await forgetUnlocks();
  await AsyncStorage.clear();
});

it('keeps each person and Room apart', () => {
  markUsed('a', 'room', 1000);
  expect(lastUsed('a', 'room')).toBe(1000);
  expect(lastUsed('b', 'room')).toBeNull();
  expect(lastUsed('a', 'other')).toBeNull();
});

it('reads the saved time after a restart', async () => {
  await AsyncStorage.setItem('room-lock:a:room', '5000');
  expect(await loadLastUsed('a', 'room')).toBe(5000);
});

it('tells open gates about an unlock until they stop listening', () => {
  const heard = jest.fn();
  const stop = onUnlock(heard);
  unlock('a', 'room');
  expect(lastUsed('a', 'room')).not.toBeNull();
  stop();
  unlock('a', 'room');
  expect(heard).toHaveBeenCalledTimes(1);
});

it('forgets every unlock on sign-out and leaves other keys', async () => {
  await AsyncStorage.setItem('other', '1');
  markUsed('a', 'room', 10_000);
  await forgetUnlocks();
  expect(lastUsed('a', 'room')).toBeNull();
  expect(await AsyncStorage.getAllKeys()).toEqual(['other']);
});
