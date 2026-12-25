import type { Message } from '../types';
import { sortKey } from './row';
import { memoryStore } from './test-db';

const me = { userId: 'me', spaceId: 'room' };

function message(n: number, extra: Partial<Message> = {}): Message {
  return {
    id: `m${String(n).padStart(3, '0')}`,
    space_id: 'room',
    sender_id: 'them',
    client_id: `c${n}`,
    kind: 'text',
    body: `words ${n}`,
    item_id: null,
    created_at: `2026-12-25T10:${String(n).padStart(2, '0')}:00.000001+00:00`,
    deleted_at: null,
    edited_at: null,
    pinned_at: null,
    pinned_by: null,
    reply_to: null,
    ...extra,
  };
}

async function setUp() {
  const all = memoryStore();
  await all.store.setOwner('me');
  return all;
}

const ids = (rows: Message[]) => rows.map((m) => m.id);

describe('the order of the copy', () => {
  it('keeps the microseconds, whatever zeros the database leaves off', () => {
    const times = [
      '2026-12-25T10:00:00+00:00',
      '2026-12-25T10:00:00.000002+00:00',
      '2026-12-25T10:00:00.1+00:00',
      '2026-12-25T10:00:00.100001+00:00',
    ];
    const keys = times.map(sortKey);
    expect(keys).toEqual([...keys].sort((a, b) => a - b));
    expect(new Set(keys).size).toBe(4);
  });

  it('pages newest first and continues from a cursor', async () => {
    const { store } = await setUp();
    await store.saveMessages(me, [message(1), message(3), message(2)], store.epoch());

    const first = await store.page(me, null, 2);
    expect(ids(first)).toEqual(['m003', 'm002']);
    const next = await store.page(me, { createdAt: first[1].created_at, id: first[1].id }, 2);
    expect(ids(next)).toEqual(['m001']);
  });
});

describe('what may be kept', () => {
  it('leaves out pings, statuses and secrets', async () => {
    const { store } = await setUp();
    await store.saveMessages(
      me,
      [
        message(1, { kind: 'ping' }),
        message(2, { kind: 'status' }),
        message(3, { kind: 'secret' }),
      ],
      store.epoch(),
    );
    expect(await store.page(me, null, 10)).toEqual([]);
  });

  it('keeps words for a text message only', async () => {
    const { store, db } = await setUp();
    await store.saveMessages(
      me,
      [message(1, { kind: 'something-new', body: 'hidden words' })],
      store.epoch(),
    );
    expect((await store.page(me, null, 10))[0].body).toBeNull();
    expect(JSON.stringify(await db.all('SELECT * FROM messages'))).not.toContain('hidden words');
  });
});

describe('changes reach the copy', () => {
  it('writes an edit over the old words', async () => {
    const { store } = await setUp();
    await store.saveMessages(me, [message(1)], store.epoch());
    await store.updateMessages(me, [message(1, { body: 'better' })], store.epoch());
    expect((await store.page(me, null, 10))[0].body).toBe('better');
  });

  it('does not add an old message through a change', async () => {
    const { store } = await setUp();
    await store.updateMessages(me, [message(1)], store.epoch());
    expect(await store.page(me, null, 10)).toEqual([]);
  });

  it('empties an unsent photo and removes its files and details', async () => {
    const { store, db, files } = await setUp();
    const photo = message(1, { kind: 'photo', item_id: 'p1', body: null });
    await store.saveMessages(me, [photo], store.epoch());
    await store.saveFile(me, 'room-media/room/photo/p1.jpg', 'https://x/1', store.epoch());
    await store.saveFile(me, 'room-media/room/photo/p1_thumb.jpg', 'https://x/2', store.epoch());
    await store.setValue(me, 'media:p1', { id: 'p1' }, store.epoch());
    expect(files.size).toBe(2);

    const unsent = { ...photo, item_id: null, deleted_at: '2026-12-25T11:00:00+00:00' };
    await store.updateMessages(me, [unsent], store.epoch());

    expect(files.size).toBe(0);
    expect(await store.getValue(me, 'media:p1')).toBeNull();
    expect((await store.page(me, null, 10))[0].item_id).toBeNull();
    // An older answer that arrives late does not bring it back.
    await store.saveMessages(me, [photo], store.epoch());
    expect((await store.page(me, null, 10))[0].deleted_at).not.toBeNull();
    expect(await db.all('SELECT * FROM stored_values')).toEqual([]);
  });

  it('removes a message deleted for me', async () => {
    const { store } = await setUp();
    await store.saveMessages(me, [message(1), message(2)], store.epoch());
    await store.removeMessages(me, ['m001'], store.epoch());
    expect(ids(await store.page(me, null, 10))).toEqual(['m002']);
  });

  it('follows pins and unpins', async () => {
    const { store } = await setUp();
    await store.saveMessages(me, [message(1), message(2)], store.epoch());
    const pinned = message(2, { pinned_at: '2026-12-25T12:00:00+00:00', pinned_by: 'me' });
    await store.setPins(me, [pinned], store.epoch());
    expect((await store.byIds(me, ['m002']))[0].pinned_at).toBe(pinned.pinned_at);
    await store.setPins(me, [], store.epoch());
    expect((await store.byIds(me, ['m002']))[0].pinned_at).toBeNull();
  });
});

describe('clearing', () => {
  async function filled() {
    const all = await setUp();
    await all.store.saveMessages(me, [message(1)], all.store.epoch());
    await all.store.saveFile(me, 'room-media/room/voice/v.m4a', 'https://x/v', all.store.epoch());
    await all.store.setValue({ userId: 'me', spaceId: '' }, 'myRoom', {}, all.store.epoch());
    return all;
  }

  const empty = async ({ db, files }: Awaited<ReturnType<typeof filled>>) => {
    expect(await db.all('SELECT * FROM messages')).toEqual([]);
    expect(await db.all('SELECT * FROM stored_values')).toEqual([]);
    expect(files.size).toBe(0);
  };

  it('removes everything at sign-out and writes nothing afterwards', async () => {
    const all = await filled();
    const asked = all.store.epoch();
    await all.store.wipe();
    await empty(all);
    // An answer that was on its way, and one asked for after.
    await all.store.saveMessages(me, [message(2)], asked);
    await all.store.saveMessages(me, [message(3)], all.store.epoch());
    await all.store.saveFile(me, 'room-media/room/voice/w.m4a', 'https://x/w', asked);
    await empty(all);
  });

  it("removes another account's copy", async () => {
    const all = await filled();
    await all.store.setOwner('someone-else');
    await empty(all);
  });

  it('removes a Room I left and does not take it back', async () => {
    const all = await filled();
    await all.store.forgetRoom(me);
    await empty(all);
    await all.store.saveMessages(me, [message(2)], all.store.epoch());
    await empty(all);
  });

  it('removes the Room the server no longer gives me, and keeps the one it does', async () => {
    const all = await filled();
    await all.store.keepOnlyRoom('me', 'room');
    expect(await all.store.page(me, null, 10)).toHaveLength(1);
    await all.store.keepOnlyRoom('me', 'another');
    expect(await all.store.page(me, null, 10)).toEqual([]);
    expect(all.files.size).toBe(0);
  });
});

describe('without the database', () => {
  it('reads nothing and breaks nothing', async () => {
    const { createRoomStore } = jest.requireActual<typeof import('./store')>('./store');
    const { memoryFiles } = jest.requireActual<typeof import('./test-db')>('./test-db');
    const store = createRoomStore(async () => null, memoryFiles().area);
    await store.setOwner('me');
    await store.saveMessages(me, [message(1)], store.epoch());
    expect(await store.isAvailable()).toBe(false);
    expect(await store.page(me, null, 10)).toEqual([]);
    expect(await store.saveFile(me, 'a', 'https://x', store.epoch())).toBeNull();
    await store.wipe();
  });
});
