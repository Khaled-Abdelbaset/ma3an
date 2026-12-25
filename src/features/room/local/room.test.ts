import { loadMessages } from '../api';
import { loadPins } from '../reply/api';
import { loadStarred } from '../stars/api';
import type { Message } from '../types';
import { loadChanges, loadHides, loadMessagesSince } from './api';
import { roomStore } from './index';
import { pinnedMessages, searchPage, starredMessages } from './room';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('../api', () => ({ loadMessages: jest.fn() }));
jest.mock('../media/photos-api', () => ({ loadPhotos: jest.fn() }));
jest.mock('../reply/api', () => ({ loadPins: jest.fn(), loadMessagesById: jest.fn() }));
jest.mock('../search/api', () => ({ loadAround: jest.fn(), searchMessages: jest.fn() }));
jest.mock('../stars/api', () => ({ loadStarred: jest.fn() }));
jest.mock('../room-api', () => ({ loadMyRoom: jest.fn() }));
jest.mock('./media', () => ({ keepFiles: jest.fn() }));
jest.mock('./api', () => ({
  SYNC_PAGE: 100,
  loadChanges: jest.fn(),
  loadHides: jest.fn(),
  loadMessagesSince: jest.fn(),
}));
jest.mock('./index', () => {
  const { memoryStore } = jest.requireActual('./test-db');
  return { roomStore: memoryStore().store };
});

const me = { userId: 'me', spaceId: 'room' };
const ok = <T>(data: T) => ({ data, error: null });
const offline = { data: null, error: 'offline' };

const message: Message = {
  id: 'm1',
  space_id: 'room',
  sender_id: 'them',
  client_id: 'c1',
  kind: 'text',
  body: 'إلى اللقاء',
  item_id: null,
  created_at: '2026-12-25T10:00:00Z',
  deleted_at: null,
  edited_at: null,
  pinned_at: null,
  pinned_by: null,
  reply_to: null,
};
/** The same row as a phone that cannot open it gets it from the server. */
const sealed: Message = { ...message, body: null, unreadable: true };
const pin = { pinned_at: '2026-12-25T11:00:00Z', pinned_by: 'me' };

beforeEach(async () => {
  jest.resetAllMocks();
  jest.mocked(loadMessages).mockResolvedValue(offline);
  jest.mocked(loadMessagesSince).mockResolvedValue(offline);
  jest.mocked(loadChanges).mockResolvedValue(offline);
  jest.mocked(loadHides).mockResolvedValue(offline);
  await roomStore.wipe();
  await roomStore.setOwner('me');
});

const keep = () => roomStore.saveMessages(me, [message], roomStore.epoch());

it('searches on the phone, offline too', async () => {
  await keep();
  expect((await searchPage(me, 'الي', null)).data).toHaveLength(1);
});

it('does not say "nothing found" while the history is not all here', async () => {
  await keep();
  expect((await searchPage(me, 'غيره', null)).error).not.toBeNull();
  await roomStore.setValue(me, 'complete', true, roomStore.epoch());
  expect(await searchPage(me, 'غيره', null)).toEqual(ok([]));
});

it('shows the words the phone holds where the server row cannot be read', async () => {
  await keep();
  jest.mocked(loadPins).mockResolvedValue(ok([{ ...sealed, ...pin }]));
  expect((await pinnedMessages(me)).data).toEqual([{ ...message, ...pin }]);
  jest.mocked(loadStarred).mockResolvedValue(ok([sealed]));
  expect((await starredMessages(me)).data?.[0].body).toBe(message.body);
});

it('shows pins and stars offline, as last seen', async () => {
  await keep();
  jest.mocked(loadPins).mockResolvedValueOnce(ok([{ ...message, ...pin }]));
  jest.mocked(loadStarred).mockResolvedValueOnce(ok([message]));
  await pinnedMessages(me);
  await starredMessages(me);

  jest.mocked(loadPins).mockResolvedValue(offline);
  jest.mocked(loadStarred).mockResolvedValue(offline);
  expect((await pinnedMessages(me)).data?.map((m) => m.id)).toEqual(['m1']);
  expect((await starredMessages(me)).data?.map((m) => m.id)).toEqual(['m1']);
});
