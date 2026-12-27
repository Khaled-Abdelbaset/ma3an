import { loadMessages } from '../api';
import { PAGE_SIZE } from '../logic';
import { loadPins } from '../reply/api';
import type { Message } from '../types';
import { loadChanges, loadHides, loadMessagesSince } from './api';
import { roomStore } from './index';
import { dropOldVoiceNotes, fillHistory, onNewsKept, readPage, syncRoom } from './sync';

jest.mock('../api', () => ({ loadMessages: jest.fn() }));
jest.mock('../reply/api', () => ({ loadPins: jest.fn() }));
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

function message(n: number, extra: Partial<Message> = {}): Message {
  const at = new Date(Date.UTC(2026, 11, 25, 0, n)).toISOString();
  return {
    id: `m${String(n).padStart(3, '0')}`,
    space_id: 'room',
    sender_id: 'them',
    client_id: `c${n}`,
    kind: 'text',
    body: `words ${n}`,
    item_id: null,
    created_at: at,
    deleted_at: null,
    edited_at: null,
    pinned_at: null,
    pinned_by: null,
    reply_to: null,
    ...extra,
  };
}

/** Newest first, as the server returns a page. */
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => message(to - i));

beforeEach(async () => {
  jest.resetAllMocks();
  jest.mocked(loadPins).mockResolvedValue(ok([]));
  jest.mocked(loadChanges).mockResolvedValue(ok([]));
  jest.mocked(loadHides).mockResolvedValue(ok([]));
  jest.mocked(loadMessagesSince).mockResolvedValue(ok([]));
  await roomStore.wipe();
  await roomStore.setOwner('me');
});

it('keeps the first page, and offline reads it from the phone', async () => {
  jest.mocked(loadMessages).mockResolvedValueOnce(ok(range(1, 3)));
  expect(await readPage(me, null)).toHaveLength(3);

  jest.mocked(loadMessages).mockResolvedValue(offline);
  jest.mocked(loadMessagesSince).mockResolvedValue(offline);
  expect((await readPage(me, null))?.map((m) => m.id)).toEqual(['m003', 'm002', 'm001']);
});

it('has nothing to show offline before the first sync', async () => {
  jest.mocked(loadMessages).mockResolvedValue(offline);
  expect(await readPage(me, null)).toBeNull();
});

it('asks only for what is new, and applies edits, unsends and deletions', async () => {
  jest.mocked(loadMessages).mockResolvedValueOnce(ok(range(10, 12)));
  await syncRoom(me);

  jest.mocked(loadMessagesSince).mockResolvedValue(ok([message(13)]));
  jest
    .mocked(loadChanges)
    .mockResolvedValue(
      ok([
        message(10, { body: 'edited', edited_at: message(14).created_at }),
        message(11, { body: null, deleted_at: message(14).created_at }),
        message(1, { body: 'far older, not held' }),
      ]),
    );
  jest.mocked(loadHides).mockResolvedValue(ok(['m012']));
  expect(await syncRoom(me)).toBe(true);

  const rows = await roomStore.page(me, null, PAGE_SIZE);
  expect(rows.map((m) => [m.id, m.body])).toEqual([
    ['m013', 'words 13'],
    ['m011', null],
    ['m010', 'edited'],
  ]);
  // Asked from a little before the newest message held.
  const [, since] = jest.mocked(loadMessagesSince).mock.calls[0];
  expect(Date.parse(since)).toBeLessThan(Date.parse(message(12).created_at));
  expect(loadMessages).toHaveBeenCalledTimes(1);
});

it('leaves no gap when a live message was kept before a sync', async () => {
  jest.mocked(loadMessages).mockResolvedValueOnce(ok([message(1)]));
  await syncRoom(me);
  await roomStore.saveMessages(me, [message(50)], roomStore.epoch());
  await syncRoom(me);
  const [, since] = jest.mocked(loadMessagesSince).mock.calls[0];
  expect(Date.parse(since)).toBeLessThanOrEqual(Date.parse(message(1).created_at));
});

it('fetches an older page once and then has it', async () => {
  jest.mocked(loadMessages).mockResolvedValueOnce(ok(range(31, 60)));
  const first = (await readPage(me, null))!;
  const last = first[first.length - 1];
  const cursor = { createdAt: last.created_at, id: last.id };

  jest.mocked(loadMessages).mockResolvedValueOnce(ok(range(11, 30)));
  expect(await readPage(me, cursor)).toHaveLength(20);
  expect(await readPage(me, cursor)).toHaveLength(20);
  expect(loadMessages).toHaveBeenCalledTimes(2);
});

it('keeps voice notes and sounds the server no longer has, until I clear them', async () => {
  jest.mocked(loadMessages).mockResolvedValueOnce(ok([message(1)]));
  const epoch = roomStore.epoch();
  const voice = (id: string, created_at: string) => ({ id, kind: 'voice', created_at });
  await roomStore.setValue(me, 'media:old', voice('old', '2026-01-01T00:00:00Z'), epoch);
  await roomStore.setValue(me, 'media:new', voice('new', '2026-12-24T00:00:00Z'), epoch);
  await roomStore.setValue(me, 'sound:s1', { id: 's1', format: 'mp3' }, epoch);
  await roomStore.saveFile(me, 'room-media/room/voice/old.m4a', 'https://x/o', epoch);
  await roomStore.saveFile(me, 'room-media/room/voice/new.m4a', 'https://x/n', epoch);
  await roomStore.saveFile(me, 'room-sounds/room/s1.mp3', 'https://x/s', epoch);

  await syncRoom(me);
  expect(await roomStore.fileUri(me, 'room-media/room/voice/old.m4a')).not.toBeNull();
  expect(await roomStore.fileUri(me, 'room-sounds/room/s1.mp3')).not.toBeNull();

  await dropOldVoiceNotes(me, Date.parse('2026-12-25T00:00:00Z'));
  expect(await roomStore.fileUri(me, 'room-media/room/voice/old.m4a')).toBeNull();
  expect(await roomStore.fileUri(me, 'room-media/room/voice/new.m4a')).not.toBeNull();
  expect(await roomStore.fileUri(me, 'room-sounds/room/s1.mp3')).not.toBeNull();
});

it('brings in the whole history once, and picks up where it stopped', async () => {
  // Newest page for the sync, then pages of 100 for the backfill.
  jest.mocked(loadMessages).mockResolvedValueOnce(ok(range(221, 250)));
  jest.mocked(loadMessages).mockResolvedValueOnce(ok(range(151, 250)));
  jest.mocked(loadMessages).mockResolvedValueOnce(offline);
  expect(await fillHistory(me)).toBe(false);

  jest.mocked(loadMessages).mockResolvedValueOnce(ok(range(51, 150)));
  jest.mocked(loadMessages).mockResolvedValueOnce(ok(range(1, 50)));
  expect(await fillHistory(me)).toBe(true);
  expect(await roomStore.page(me, null, 1000)).toHaveLength(250);
  // It went on from the oldest it had fetched.
  expect(jest.mocked(loadMessages).mock.calls[3][1]?.id).toBe('m151');

  expect(await fillHistory(me)).toBe(true);
  expect(loadMessages).toHaveBeenCalledTimes(5);
});

it('writes nothing when I signed out while the server was answering', async () => {
  jest.mocked(loadMessages).mockImplementation(async () => {
    await roomStore.wipe();
    return ok(range(1, 2));
  });
  await syncRoom(me);
  expect(await roomStore.page(me, null, PAGE_SIZE)).toEqual([]);
});

it('fetches everything that reaches a Room that was empty at the first sync', async () => {
  jest.mocked(loadMessages).mockResolvedValue(ok([]));
  await syncRoom(me);
  jest.mocked(loadMessagesSince).mockResolvedValue(ok([message(1)]));
  await syncRoom(me);
  expect(await roomStore.page(me, null, PAGE_SIZE)).toHaveLength(1);
  expect(loadMessages).toHaveBeenCalledTimes(1);
});

it('tells of new messages before asking for edits, hides and pins', async () => {
  jest.mocked(loadMessages).mockResolvedValueOnce(ok(range(1, 2)));
  await syncRoom(me);

  jest.mocked(loadMessagesSince).mockResolvedValue(ok([message(3)]));
  // Not answered yet: the news must not wait for it.
  let answer: () => void = () => {};
  jest
    .mocked(loadChanges)
    .mockReturnValue(new Promise((resolve) => (answer = () => resolve(ok([])))));
  const told = new Promise<string>((resolve) => {
    const stop = onNewsKept((scope) => {
      stop();
      resolve(scope.spaceId);
    });
  });
  const running = syncRoom(me);

  expect(await told).toBe('room');
  expect((await roomStore.page(me, null, PAGE_SIZE))[0].id).toBe('m003');
  answer();
  expect(await running).toBe(true);
});
