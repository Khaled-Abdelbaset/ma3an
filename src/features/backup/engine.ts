/**
 * Making, finding and restoring a backup (PRIVACY_DESIGN.md §9). The phone and Drive are passed
 * in, so the whole round trip is tested as is.
 */
import { fromBase64, toBase64, utf8 } from '@/features/crypto/bytes';
import { randomBytes, type Argon2Settings } from '@/features/crypto/primitives';
import type { Keyring } from '@/features/crypto/logic';
import { attachments, soundFile } from '@/features/room/local/row';
import type { RoomStore, Scope } from '@/features/room/local/types';
import type { Message } from '@/features/room/types';

import type { DriveFile } from './drive';
import { BackupError, errorCode } from './errors';
import {
  digest,
  FORMAT,
  headerName,
  hex,
  mediaName,
  openFile,
  openSnapshot,
  parseHeader,
  prefix,
  sealFile,
  sealSnapshot,
  snapshotName,
  unwrapKey,
  wrapKey,
  type Header,
} from './format';
import type { Vault } from './vault';

export type BackupDrive = {
  list: () => Promise<DriveFile[]>;
  upload: (uri: string, name: string) => Promise<DriveFile>;
  download: (id: string, targetUri: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
};

/** Short-lived files, in the app's cache. */
export type TempFiles = {
  write: (name: string, bytes: Uint8Array) => Promise<string>;
  read: (uri: string) => Promise<Uint8Array>;
  /** Where a download may go. */
  uri: (name: string) => string;
  remove: (uri: string) => void;
};

export type EngineDeps = {
  drive: (userId: string) => Promise<BackupDrive>;
  store: Pick<
    RoomStore,
    | 'isAvailable'
    | 'snapshot'
    | 'epoch'
    | 'page'
    | 'getValue'
    | 'saveMessages'
    | 'setValue'
    | 'fileUri'
    | 'saveFile'
  >;
  temp: TempFiles;
  vault: Vault;
  keys: {
    export: (userId: string) => Promise<Keyring | null>;
    restore: (userId: string, ring: Keyring) => Promise<void>;
  };
  /** My Room's id, or null with none. Throws when that cannot be known. */
  roomId: (userId: string) => Promise<string | null>;
  appVersion: string;
  argon?: Argon2Settings;
};

export type Step =
  { step: 'preparing' } | { step: 'files'; done: number; total: number } | { step: 'finishing' };

export type Watch = { report: (step: Step) => void; cancelled: () => boolean };

export type Found = { createdAt: string; bytes: number; messages: number };

export type Outcome = {
  /** Files that could not be included or brought back. */
  missing: number;
  /** False when a restore brought back keys only: the backup is of another Room. */
  chats: boolean;
};

type Snapshot = {
  v: 1;
  userId: string;
  spaceId: string | null;
  keyring: Keyring | null;
  messages: Message[];
  values: { key: string; value: unknown }[];
  /** Newest first: names as the phone's copy knows them. */
  files: string[];
};

export const MIN_PASSWORD = 8;

const randomId = () => hex(randomBytes(8));

/** The photos, voice notes, our own sounds and memory photos this copy refers to, newest first. */
export function keptFiles(
  spaceId: string,
  messages: Message[],
  values: { key: string; value: unknown }[],
): string[] {
  const names = messages.flatMap((message) => attachments(message).files);
  for (const { key, value } of values) {
    // A memory's photo, under the name its record holds.
    const photo = key.startsWith('memory:') ? (value as { photo: string | null }).photo : null;
    if (photo) names.push(photo);
    if (!key.startsWith('sound:')) continue;
    const sound = value as { id: string; format: string };
    names.push(soundFile(spaceId, sound.id, sound.format));
  }
  return [...new Set(names)];
}

export function createEngine(deps: EngineDeps) {
  const { temp } = deps;

  const stop = (watch: Watch) => {
    if (watch.cancelled()) throw new BackupError('cancelled');
  };

  async function fetchBytes(drive: BackupDrive, file: DriveFile): Promise<Uint8Array> {
    const uri = temp.uri(`in-${randomId()}`);
    try {
      await drive.download(file.id, uri);
      return await temp.read(uri);
    } finally {
      temp.remove(uri);
    }
  }

  async function put(drive: BackupDrive, name: string, bytes: Uint8Array): Promise<DriveFile> {
    const uri = await temp.write(`out-${randomId()}`, bytes);
    try {
      return await drive.upload(uri, name);
    } finally {
      temp.remove(uri);
    }
  }

  /** The newest header in Drive, which is what makes a backup count; null with none. */
  async function readHeader(drive: BackupDrive, files: DriveFile[], userId: string) {
    const file = files.find((f) => f.name === headerName(userId));
    if (!file) return null;
    return parseHeader(new TextDecoder().decode(await fetchBytes(drive, file)));
  }

  const mine = (files: DriveFile[], userId: string) =>
    files.filter((f) => f.name.startsWith(prefix(userId)));

  async function find(userId: string): Promise<Found | null> {
    const drive = await deps.drive(userId);
    const files = await drive.list();
    const header = await readHeader(drive, files, userId);
    if (!header) return null;
    const bytes = mine(files, userId).reduce((sum, f) => sum + f.size, 0);
    return { createdAt: header.createdAt, bytes, messages: header.messages };
  }

  /** The first password. It never goes over an existing backup: that one is restored or deleted. */
  async function setPassword(userId: string, password: string): Promise<void> {
    const drive = await deps.drive(userId);
    if ((await drive.list()).some((f) => f.name === headerName(userId))) {
      throw new BackupError('exists');
    }
    const master = randomBytes(32);
    const wrapped = await wrapKey(master, randomId(), userId, password, deps.argon);
    await deps.vault.save(userId, { ...wrapped, master: toBase64(master) });
  }

  /** Rewraps the same master key, so nothing already uploaded changes. */
  async function changePassword(userId: string, password: string): Promise<void> {
    const key = await deps.vault.load(userId);
    if (!key) throw new BackupError('noKey');
    const wrapped = await wrapKey(fromBase64(key.master), key.keyId, userId, password, deps.argon);
    const drive = await deps.drive(userId);
    const files = await drive.list();
    const header = await readHeader(drive, files, userId);
    if (header && header.keyId !== key.keyId) throw new BackupError('otherKey');
    if (header) {
      const next: Header = { ...header, ...wrapped };
      await put(drive, headerName(userId), utf8(JSON.stringify(next)));
      for (const file of files.filter((f) => f.name === headerName(userId))) {
        await drive.remove(file.id);
      }
    }
    await deps.vault.save(userId, { ...wrapped, master: key.master });
  }

  /**
   * New files first, then the snapshot, then the header (the moment it counts), then what nothing
   * refers to any more. Stopped anywhere, the previous backup stays whole.
   */
  async function backup(
    userId: string,
    watch: Watch,
    options: { replace?: boolean } = {},
  ): Promise<Outcome & { createdAt: string }> {
    watch.report({ step: 'preparing' });
    const key = await deps.vault.load(userId);
    if (!key) throw new BackupError('noKey');
    if (!(await deps.store.isAvailable())) throw new BackupError('unavailable');
    const master = fromBase64(key.master);
    const drive = await deps.drive(userId);
    const files = await drive.list();
    const before = await readHeader(drive, files, userId);
    if (before && before.keyId !== key.keyId) throw new BackupError('otherKey');

    const spaceId = await deps.roomId(userId);
    const scope: Scope = { userId, spaceId: spaceId ?? '' };
    // Throws if the copy cannot be read: an unreadable chat must never look like an empty one.
    const content = spaceId ? await deps.store.snapshot(scope) : { messages: [], values: [] };
    // A phone just set up, or signed out and in again, must not replace the whole chat.
    if (!options.replace && before && content.messages.length < before.messages / 2) {
      throw new BackupError('shrunk');
    }

    const names = spaceId ? keptFiles(spaceId, content.messages, content.values) : [];
    const there = new Set(files.map((f) => f.name));
    const used = new Set<string>();
    let missing = 0;
    for (const [index, name] of names.entries()) {
      stop(watch);
      watch.report({ step: 'files', done: index, total: names.length });
      const target = mediaName(userId, key.keyId, name);
      if (there.has(target)) {
        used.add(target);
        continue;
      }
      const uri = await deps.store.fileUri(scope, name);
      if (!uri) {
        missing += 1;
        continue;
      }
      await put(drive, target, sealFile(master, target, await temp.read(uri)));
      used.add(target);
    }

    stop(watch);
    watch.report({ step: 'finishing' });
    const createdAt = new Date().toISOString();
    const snapshot: Snapshot = {
      v: 1,
      userId,
      spaceId,
      keyring: await deps.keys.export(userId),
      messages: content.messages,
      values: content.values,
      files: names,
    };
    const name = snapshotName(userId, randomId());
    const sealed = sealSnapshot(master, name, utf8(JSON.stringify(snapshot)));
    await put(drive, name, sealed);
    used.add(name);
    stop(watch);
    const { master: _, ...wrapped } = key;
    const header: Header = {
      ...wrapped,
      format: FORMAT,
      appVersion: deps.appVersion,
      createdAt,
      spaceId,
      messages: content.messages.length,
      snapshot: { name, sha256: digest(sealed) },
    };
    await put(drive, headerName(userId), utf8(JSON.stringify(header)));

    // The new backup counts from here; a failed tidy-up is finished by the next one.
    for (const file of mine(files, userId)) {
      if (!used.has(file.name)) await drive.remove(file.id).catch(() => undefined);
    }
    return { createdAt, missing, chats: true };
  }

  /**
   * Keys first, then the messages, then the files, newest first. Run again after a break, it
   * skips what is already here. What the phone has that the backup lacks is kept.
   */
  async function restore(userId: string, password: string, watch: Watch): Promise<Outcome> {
    watch.report({ step: 'preparing' });
    const drive = await deps.drive(userId);
    const files = await drive.list();
    const header = await readHeader(drive, files, userId);
    if (!header) throw new BackupError('noBackup');
    const master = await unwrapKey(header, userId, password);
    const file = files.find((f) => f.name === header.snapshot.name);
    if (!file) throw new BackupError('damaged');
    const sealed = await fetchBytes(drive, file);
    if (digest(sealed) !== header.snapshot.sha256) throw new BackupError('damaged');
    const snapshot = JSON.parse(
      new TextDecoder().decode(openSnapshot(master, header.snapshot.name, sealed)),
    ) as Snapshot;
    if (snapshot.v !== 1 || snapshot.userId !== userId) throw new BackupError('damaged');
    stop(watch);

    if (snapshot.keyring) await deps.keys.restore(userId, snapshot.keyring);
    const { keyId, kdf, wrappedKey } = header;
    await deps.vault.save(userId, { keyId, kdf, wrappedKey, master: toBase64(master) });

    const spaceId = await deps.roomId(userId);
    if (!snapshot.spaceId || snapshot.spaceId !== spaceId) {
      return { missing: 0, chats: snapshot.messages.length === 0 };
    }
    if (!(await deps.store.isAvailable())) throw new BackupError('unavailable');
    const scope: Scope = { userId, spaceId };
    const epoch = deps.store.epoch();
    await deps.store.saveMessages(scope, snapshot.messages, epoch);
    // The store swallows its own failures, so look before calling it done.
    if (snapshot.messages.length > 0 && (await deps.store.page(scope, null, 1)).length === 0) {
      throw new BackupError('other');
    }
    for (const { key, value } of snapshot.values) {
      if ((await deps.store.getValue(scope, key)) === null) {
        await deps.store.setValue(scope, key, value, epoch);
      }
    }

    let missing = 0;
    for (const [index, name] of snapshot.files.entries()) {
      stop(watch);
      watch.report({ step: 'files', done: index, total: snapshot.files.length });
      if (await deps.store.fileUri(scope, name)) continue;
      const target = mediaName(userId, keyId, name);
      const source = files.find((f) => f.name === target);
      if (!source) {
        missing += 1;
        continue;
      }
      try {
        const plain = openFile(master, target, await fetchBytes(drive, source));
        const uri = await temp.write(`plain-${randomId()}`, plain);
        try {
          if (!(await deps.store.saveFile(scope, name, uri, epoch))) missing += 1;
        } finally {
          temp.remove(uri);
        }
      } catch (e) {
        // Without a network or access the rest would fail too: stop, and go on next time.
        if (['network', 'auth'].includes(errorCode(e))) throw e;
        missing += 1;
      }
    }
    return { missing, chats: true };
  }

  /** Removes this account's backup from Drive and forgets its key here. */
  async function erase(userId: string): Promise<void> {
    const drive = await deps.drive(userId);
    const files = mine(await drive.list(), userId);
    // The header first: from then on there is no backup, even if this is interrupted.
    files.sort(
      (a, b) => Number(b.name === headerName(userId)) - Number(a.name === headerName(userId)),
    );
    for (const file of files) await drive.remove(file.id);
    await deps.vault.remove(userId);
  }

  return { find, setPassword, changePassword, backup, restore, erase };
}

export type Engine = ReturnType<typeof createEngine>;
