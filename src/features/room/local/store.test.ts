import type { Message } from '../types';
import { foldSearch, sortKey } from './row';
import { createRoomStore } from './store';
import { memoryDb, memoryFiles, memoryStore } from './test-db';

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

describe('what the screens look up (PB6)', () => {
  it('folds Arabic as the database does', () => {
    expect(foldSearch('أَهْـلاً إلى مدرسةٍ ١٢')).toBe('اهلا الي مدرسه 12');
  });

  it('finds words in text messages only, and not in unsent ones', async () => {
    const { store } = await setUp();
    await store.saveMessages(
      me,
      [
        message(1, { body: 'صَباح الخير' }),
        message(2, { body: 'مساء الخير' }),
        message(3, { kind: 'sticker', body: null, item_id: 'خير' }),
        message(4, { body: 'كل خير', deleted_at: message(5).created_at }),
      ],
      store.epoch(),
    );
    const found = await store.search(me, foldSearch('الخير'), null, 10);
    expect(ids(found)).toEqual(['m002', 'm001']);
    const next = { createdAt: found[0].created_at, id: found[0].id };
    expect(ids(await store.search(me, foldSearch('صباح'), next, 10))).toEqual(['m001']);

    await store.updateMessages(
      me,
      [message(1, { body: 'تعديل', edited_at: message(6).created_at })],
      store.epoch(),
    );
    expect(await store.search(me, foldSearch('صباح'), null, 10)).toEqual([]);
  });

  it('lists photos that were not unsent, and pins', async () => {
    const { store } = await setUp();
    const photo = (n: number, extra: Partial<Message> = {}) =>
      message(n, { kind: 'photo', body: null, item_id: `p${n}`, ...extra });
    await store.saveMessages(me, [photo(1), photo(2), message(3)], store.epoch());
    await store.updateMessages(
      me,
      [photo(2, { deleted_at: message(4).created_at, item_id: null })],
      store.epoch(),
    );
    expect(ids(await store.photos(me, null, 10))).toEqual(['m001']);

    const pinned = { pinned_at: message(5).created_at, pinned_by: 'me' };
    await store.setPins(me, [message(3, pinned)], store.epoch());
    expect(ids(await store.pinned(me))).toEqual(['m003']);
    await store.setPins(me, [photo(1, pinned)], store.epoch());
    expect(ids(await store.pinned(me))).toEqual(['m001']);
  });

  it('gives a message with what surrounded it', async () => {
    const { store } = await setUp();
    await store.saveMessages(
      me,
      [1, 2, 3, 4, 5, 6].map((n) => message(n)),
      store.epoch(),
    );
    expect(ids(await store.around(me, message(3), 1, 2))).toEqual(['m005', 'm004', 'm003', 'm002']);
  });

  it('keeps the words of a row the server no longer carries (PB9)', async () => {
    const { store } = await setUp();
    await store.saveMessages(me, [message(1)], store.epoch());
    await store.saveMessages(me, [message(1, { body: null })], store.epoch());
    expect((await store.page(me, null, 1))[0].body).toBe('words 1');

    const unsent = message(1, { body: null, deleted_at: message(2).created_at });
    await store.saveMessages(me, [unsent], store.epoch());
    expect((await store.page(me, null, 1))[0].body).toBeNull();
  });

  it('fills in the new columns of a copy made before them', async () => {
    const db = memoryDb();
    await db.exec(`CREATE TABLE messages (
      user_id TEXT NOT NULL, space_id TEXT NOT NULL, id TEXT NOT NULL,
      at INTEGER NOT NULL, row TEXT NOT NULL, PRIMARY KEY (user_id, space_id, id))`);
    const old = message(1);
    await db.run('INSERT INTO messages VALUES (?, ?, ?, ?, ?)', [
      'me',
      'room',
      old.id,
      sortKey(old.created_at),
      JSON.stringify(old),
    ]);
    const store = createRoomStore(async () => db, memoryFiles().area);
    expect(ids(await store.search(me, 'words', null, 10))).toEqual(['m001']);
  });
});
