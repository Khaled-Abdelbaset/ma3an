// The whole round trip: a phone, its Drive, then a new phone. Node stands in for the crypto
// library, and the phone's copy is the real store on an in-memory database.
import type { Keyring } from '@/features/crypto/logic';
import { attachments } from '@/features/room/local/row';
import { memoryDb } from '@/features/room/local/test-db';
import { createRoomStore } from '@/features/room/local/store';
import type { FileArea } from '@/features/room/local/types';
import type { Message } from '@/features/room/types';

import { DriveError, type DriveFile } from './drive';
import { createEngine, type EngineDeps, type Step, type Watch } from './engine';
import { mergeKeyrings } from './keyring';
import type { StoredKey } from './vault';

jest.mock('react-native-quick-crypto', () => jest.requireActual('crypto'));
jest.mock('@/features/crypto/keys', () => ({}));

const scope = { userId: 'u1', spaceId: 's1' };
const ring: Keyring = {
  v: 1,
  current: { keyId: 'k', publicKey: 'p', privateKey: 'PRIVATE' },
  earlier: [],
  replaces: null,
};

const message = (n: number, kind = 'text'): Message =>
  ({
    id: `m${n}`,
    space_id: 's1',
    sender_id: 'u1',
    kind,
    body: kind === 'text' ? `SECRET-WORDS ${n}` : null,
    item_id: kind === 'text' ? null : `item${n}`,
    created_at: `2026-12-25T10:00:0${n}Z`,
    deleted_at: null,
    pinned_at: null,
  }) as Message;

/** One Drive, shared by the phones. */
function fakeDrive(disk: Map<string, Uint8Array>) {
  const files: (DriveFile & { bytes: Uint8Array })[] = [];
  let next = 0;
  let failOn: string | null = null;
  const uploaded: string[] = [];
  return {
    files,
    uploaded,
    failOn: (part: string | null) => (failOn = part),
    api: {
      list: async () => [...files].reverse(),
      upload: async (uri: string, name: string) => {
        if (failOn && name.includes(failOn)) throw new DriveError('network');
        const bytes = disk.get(uri) as Uint8Array;
        const file = { id: `d${++next}`, name, size: bytes.length, modifiedTime: '', bytes };
        files.push(file);
        uploaded.push(name);
        return file;
      },
      download: async (id: string, uri: string) => {
        disk.set(uri, files.find((f) => f.id === id)!.bytes);
      },
      remove: async (id: string) => {
        files.splice(
          files.findIndex((f) => f.id === id),
          1,
        );
      },
    },
  };
}

const disk = new Map<string, Uint8Array>();

/** A phone: its own copy, secure store and keys. */
async function phone(drive: ReturnType<typeof fakeDrive>, keys: Keyring | null = null) {
  const area: FileArea = {
    uri: async (path) => (disk.has(`copy:${path}`) ? `copy:${path}` : null),
    save: async (path, source) => {
      disk.set(`copy:${path}`, disk.get(source) as Uint8Array);
      return `copy:${path}`;
    },
    remove: async () => {},
    size: async () => 0,
  };
  // Each phone has its own folder.
  const id = Math.random().toString(36).slice(2);
  const own: FileArea = {
    uri: (path) => area.uri(`${id}/${path}`),
    save: (path, source) => area.save(`${id}/${path}`, source),
    remove: (path) => area.remove(`${id}/${path}`),
    size: (path) => area.size(`${id}/${path}`),
  };
  const db = memoryDb();
  const store = createRoomStore(async () => db, own);
  await store.setOwner('u1');
  let key: StoredKey | null = null;
  let held = keys;
  const deps: EngineDeps = {
    drive: async () => drive.api,
    store,
    temp: {
      write: async (name, bytes) => {
        disk.set(`tmp:${name}`, bytes);
        return `tmp:${name}`;
      },
      read: async (uri) => disk.get(uri) as Uint8Array,
      uri: (name) => `tmp:${name}`,
      remove: (uri) => void disk.delete(uri),
    },
    vault: {
      load: async () => key,
      save: async (_user, value) => void (key = value),
      remove: async () => void (key = null),
    },
    keys: { export: async () => held, restore: async (_user, value) => void (held = value) },
    roomId: async () => 's1',
    appVersion: '1.0.0',
    argon: { memoryKiB: 64, passes: 1, lanes: 1 },
  };
  return { store, db, engine: createEngine(deps), keys: () => held };
}

async function fill(store: Awaited<ReturnType<typeof phone>>['store']) {
  const messages = [message(3, 'voice'), message(2), message(1)];
  await store.saveMessages(scope, messages, store.epoch());
  disk.set('source:voice', new Uint8Array([1, 2, 3]));
  await store.saveFile(scope, 'room-media/s1/item3.m4a', 'source:voice', store.epoch());
  const names = attachments(message(3, 'voice')).files;
  await store.saveFile(scope, names[0], 'source:voice', store.epoch());
  return names[0];
}

const watch = (): Watch & { steps: Step[] } => {
  const steps: Step[] = [];
  return { steps, report: (s) => steps.push(s), cancelled: () => false };
};

const text = (bytes: Uint8Array) => Array.from(bytes, (b) => String.fromCharCode(b)).join('');

async function backedUp() {
  const drive = fakeDrive(disk);
  const old = await phone(drive, ring);
  const voice = await fill(old.store);
  await old.engine.setPassword('u1', 'long password');
  await old.engine.backup('u1', watch());
  return { drive, old, voice };
}

it('restores chats, files and keys on a new phone, and uploads nothing readable', async () => {
  const { drive, voice } = await backedUp();
  for (const file of drive.files) {
    expect(text(file.bytes)).not.toContain('SECRET-WORDS');
    expect(text(file.bytes)).not.toContain('PRIVATE');
  }
  const fresh = await phone(drive);
  const seen = watch();
  await expect(fresh.engine.restore('u1', 'long password', seen)).resolves.toEqual({
    missing: 0,
    chats: true,
  });
  expect((await fresh.store.page(scope, null, 10)).map((m) => m.id)).toEqual(['m3', 'm2', 'm1']);
  expect(disk.get((await fresh.store.fileUri(scope, voice)) as string)).toEqual(
    new Uint8Array([1, 2, 3]),
  );
  expect(fresh.keys()).toEqual(ring);
  expect([...disk.keys()].filter((k) => k.startsWith('tmp:'))).toEqual([]);
  await expect(fresh.engine.find('u1')).resolves.toMatchObject({ messages: 3 });
});

it('says wrong password and changes nothing', async () => {
  const { drive } = await backedUp();
  const fresh = await phone(drive);
  await expect(fresh.engine.restore('u1', 'not it at all', watch())).rejects.toMatchObject({
    code: 'password',
  });
  expect(await fresh.store.page(scope, null, 10)).toEqual([]);
  expect(fresh.keys()).toBeNull();
});

it('uploads a file once and keeps one snapshot and one header', async () => {
  const { drive, old } = await backedUp();
  const before = drive.uploaded.length;
  await old.engine.backup('u1', watch());
  expect(drive.uploaded.slice(before).filter((n) => n.includes('-f-'))).toEqual([]);
  expect(drive.files.filter((f) => f.name.includes('-db-'))).toHaveLength(1);
  expect(drive.files.filter((f) => f.name.endsWith('header.json'))).toHaveLength(1);
});

it('keeps the last good backup when one fails halfway', async () => {
  const { drive, old } = await backedUp();
  drive.failOn('header');
  await old.store.saveMessages(scope, [message(4)], old.store.epoch());
  await expect(old.engine.backup('u1', watch())).rejects.toMatchObject({ code: 'network' });
  drive.failOn(null);
  const fresh = await phone(drive);
  await fresh.engine.restore('u1', 'long password', watch());
  expect(await fresh.store.page(scope, null, 10)).toHaveLength(3);
});

it('never lets an emptier phone replace the backup by itself', async () => {
  const { old } = await backedUp();
  await old.store.removeMessages(scope, ['m1', 'm2'], old.store.epoch());
  await expect(old.engine.backup('u1', watch())).rejects.toMatchObject({ code: 'shrunk' });
  await expect(old.engine.backup('u1', watch(), { replace: true })).resolves.toBeDefined();
});

it('does not set a password over a backup, and another key cannot overwrite it', async () => {
  const { drive, old } = await backedUp();
  const fresh = await phone(drive);
  await expect(fresh.engine.setPassword('u1', 'another password')).rejects.toMatchObject({
    code: 'exists',
  });
  await expect(fresh.engine.backup('u1', watch())).rejects.toMatchObject({ code: 'noKey' });
  await old.engine.erase('u1');
  expect(drive.files).toEqual([]);
  await expect(fresh.engine.find('u1')).resolves.toBeNull();
});

it('changes the password without uploading the files again', async () => {
  const { drive, old } = await backedUp();
  await old.engine.changePassword('u1', 'the new password');
  const fresh = await phone(drive);
  await expect(fresh.engine.restore('u1', 'long password', watch())).rejects.toMatchObject({
    code: 'password',
  });
  await expect(fresh.engine.restore('u1', 'the new password', watch())).resolves.toMatchObject({
    missing: 0,
  });
});

it('stops when cancelled, leaving no new backup', async () => {
  const drive = fakeDrive(disk);
  const old = await phone(drive, ring);
  await fill(old.store);
  await old.engine.setPassword('u1', 'long password');
  await expect(
    old.engine.backup('u1', { report: () => {}, cancelled: () => true }),
  ).rejects.toMatchObject({ code: 'cancelled' });
  await expect(old.engine.find('u1')).resolves.toBeNull();
});

it('keeps this phone’s current key and adds the backup’s to the earlier ones', () => {
  const here: Keyring = {
    v: 1,
    current: { keyId: 'new', publicKey: 'p', privateKey: 'q' },
    earlier: [],
    replaces: 'k',
  };
  expect(mergeKeyrings(here, ring).earlier.map((k) => k.keyId)).toEqual(['k']);
  expect(mergeKeyrings(null, ring)).toBe(ring);
});
