import { roomStore } from '@/features/room/local';

import { loadReactions } from './api';
import { fetchReactions, keptReactions } from './kept';
import type { Reaction } from './logic';

jest.mock('./api', () => ({ loadReactions: jest.fn() }));
jest.mock('@/features/room/local', () => {
  const { memoryStore } = jest.requireActual('@/features/room/local/test-db');
  return { roomStore: memoryStore().store };
});

const me = { userId: 'me', spaceId: 'room' };
const rows = [{ id: 'r1', emoji: 'x', user_id: 'them' }] as Reaction[];

beforeEach(async () => {
  await roomStore.wipe();
  await roomStore.setOwner('me');
});

it('keeps what the server answered, and keeps it when the next ask fails', async () => {
  expect(await keptReactions(me)).toBeNull();
  jest.mocked(loadReactions).mockResolvedValueOnce({ data: rows, error: null });
  await fetchReactions(me, undefined);
  expect(await keptReactions(me)).toEqual(rows);

  jest.mocked(loadReactions).mockResolvedValueOnce({ data: null, error: 'offline' });
  await fetchReactions(me, rows);
  expect(await keptReactions(me)).toEqual(rows);
});
