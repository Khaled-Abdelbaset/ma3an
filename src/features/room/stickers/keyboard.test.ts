import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';

import * as outbox from '../outbox';
import { sendKeyboardSticker } from './keyboard';
import { loadStickers, saveSticker } from './photo-api';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../outbox', () => ({ sendSticker: jest.fn() }));
jest.mock('./photo-api', () => ({ loadStickers: jest.fn(), saveSticker: jest.fn() }));

const room = { client: new QueryClient(), userId: 'me', spaceId: 'space' };
const image = { uri: 'file:///cache/a.webp', hash: 'abc' };
const save = jest.mocked(saveSticker);
const load = jest.mocked(loadStickers);

/** The ids the room has, as `loadStickers` answers them. */
const live = (...ids: string[]) =>
  load.mockResolvedValue({ data: ids.map((id) => ({ id })) as never, error: null });

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  globalThis.fetch = jest.fn().mockResolvedValue({ arrayBuffer: async () => new ArrayBuffer(3) });
  save.mockResolvedValue({ data: {} as never, error: null });
  live();
});

it('saves a new picture and sends it', async () => {
  const result = await sendKeyboardSticker(room, image);
  expect(save).toHaveBeenCalledTimes(1);
  expect(result.itemId).toBe(`u/${save.mock.calls[0][1]}`);
  expect(outbox.sendSticker).toHaveBeenCalledWith(room, result.itemId);
});

it('sends the same picture again without a second copy', async () => {
  const first = await sendKeyboardSticker(room, image);
  live(first.itemId!.slice(2));
  const second = await sendKeyboardSticker(room, image);
  expect(second.itemId).toBe(first.itemId);
  expect(save).toHaveBeenCalledTimes(1);
  expect(outbox.sendSticker).toHaveBeenCalledTimes(2);
});

it('saves it anew after it was removed from the tray', async () => {
  const first = await sendKeyboardSticker(room, image);
  const second = await sendKeyboardSticker(room, image);
  expect(second.itemId).not.toBe(first.itemId);
  expect(save).toHaveBeenCalledTimes(2);
});

it('does not send what could not be saved', async () => {
  save.mockResolvedValue({ data: null, error: 'full' });
  expect(await sendKeyboardSticker(room, image)).toEqual({ itemId: null, error: 'full' });
  expect(outbox.sendSticker).not.toHaveBeenCalled();
});
