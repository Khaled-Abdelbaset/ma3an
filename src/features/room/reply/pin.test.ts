import { QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';

import { keepMessage } from '../local/room';
import type { Message } from '../types';
import { savePin } from './api';
import { setPin } from './pin';

jest.mock('../local/room', () => ({ keepMessage: jest.fn() }));
jest.mock('./api', () => ({ savePin: jest.fn() }));

const message = { id: 'm1', pinned_at: null, pinned_by: null } as Message;
const room = () => ({ client: new QueryClient(), userId: 'u', spaceId: 's' });
const pinsOf = (r: ReturnType<typeof room>) =>
  r.client.getQueryData<Message[]>(queryKeys.roomPins('u', 's'));

it('keeps the pin the server answered with', async () => {
  const r = room();
  r.client.setQueryData(queryKeys.roomPins('u', 's'), []);
  const saved = { ...message, pinned_at: '2026-12-24T10:00:00Z', pinned_by: 'u' };
  jest.mocked(savePin).mockResolvedValue({ data: saved, error: null });
  await expect(setPin(r, message, true)).resolves.toBeNull();
  expect(pinsOf(r)).toEqual([saved]);
  expect(keepMessage).toHaveBeenCalledWith(r, saved, false);
  r.client.clear();
});

it('takes the pin back and says why when the server refuses', async () => {
  const r = room();
  r.client.setQueryData(queryKeys.roomPins('u', 's'), []);
  jest.mocked(savePin).mockResolvedValue({ data: null, error: 'full' });
  await expect(setPin(r, message, true)).resolves.toBe('full');
  expect(pinsOf(r)).toEqual([]);
  r.client.clear();
});
