/**
 * What a backup looks like in Drive (PRIVACY_DESIGN.md §9). Pure: bytes in, bytes out.
 *
 *  - a random master key, kept in Drive only wrapped by the password (Argon2id, then AES-256-GCM)
 *  - every file is AES-256-GCM with its own key: HKDF of the master key and a random salt
 *  - the snapshot is cut into chunks that carry their number and a "last" flag in the additional
 *    data, so a shortened or reordered file is refused
 */
import { concatBytes, fromBase64, toBase64, utf8 } from '@/features/crypto/bytes';
import {
  aesGcmDecrypt,
  aesGcmEncrypt,
  argon2id,
  BACKUP_ARGON2,
  hkdfSha256,
  KEY_BYTES,
  NONCE_BYTES,
  randomBytes,
  sha256,
  TAG_BYTES,
  type Argon2Settings,
} from '@/features/crypto/primitives';

import { BackupError } from './errors';

export const FORMAT = 1;
export const CHUNK = 1024 * 1024;
const SALT_BYTES = 32;
const MAGIC = [0x4d, 0x41, 0x33, 0x42, FORMAT]; // "MA3B" and the version

export type Wrapped = {
  /** Names the master key, so a phone knows whether Drive's backup is one it can add to. */
  keyId: string;
  kdf: Argon2Settings & { salt: string };
  wrappedKey: string;
};

export type Header = Wrapped & {
  format: number;
  appVersion: string;
  createdAt: string;
  spaceId: string | null;
  messages: number;
  snapshot: { name: string; sha256: string };
};

export const prefix = (userId: string) => `ma3an-${userId}-`;
export const headerName = (userId: string) => `${prefix(userId)}header.json`;
export const snapshotName = (userId: string, id: string) => `${prefix(userId)}db-${id}.bin`;

export const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

export const digest = (bytes: Uint8Array) => hex(sha256(bytes));

/** One Drive file per kept file and master key: it never changes, so it is uploaded once. */
export const mediaName = (userId: string, keyId: string, name: string) =>
  `${prefix(userId)}f-${keyId.slice(0, 8)}-${digest(utf8(name)).slice(0, 32)}.bin`;

const fileKey = (master: Uint8Array, salt: Uint8Array, what: string) =>
  hkdfSha256(master, salt, utf8(`ma3an/backup/${what}/v1`));

/** salt | nonce | ciphertext and tag */
export function sealFile(master: Uint8Array, name: string, plain: Uint8Array): Uint8Array {
  const salt = randomBytes(SALT_BYTES);
  const nonce = randomBytes(NONCE_BYTES);
  const aad = utf8(`ma3an|backup|file|${name}`);
  return concatBytes(salt, nonce, aesGcmEncrypt(fileKey(master, salt, 'file'), nonce, plain, aad));
}

export function openFile(master: Uint8Array, name: string, sealed: Uint8Array): Uint8Array {
  const salt = sealed.subarray(0, SALT_BYTES);
  const nonce = sealed.subarray(SALT_BYTES, SALT_BYTES + NONCE_BYTES);
  try {
    return aesGcmDecrypt(
      fileKey(master, salt, 'file'),
      nonce,
      sealed.subarray(SALT_BYTES + NONCE_BYTES),
      utf8(`ma3an|backup|file|${name}`),
    );
  } catch {
    throw new BackupError('damaged');
  }
}

const chunkData = (name: string, index: number, last: boolean) =>
  utf8(`ma3an|backup|db|${name}|${index}|${last ? 1 : 0}`);

/** MA3B version | salt | chunks of (nonce | ciphertext and tag), all but the last one full. */
export function sealSnapshot(
  master: Uint8Array,
  name: string,
  plain: Uint8Array,
  chunk = CHUNK,
): Uint8Array {
  const salt = randomBytes(SALT_BYTES);
  const key = fileKey(master, salt, 'db');
  const parts: Uint8Array[] = [new Uint8Array(MAGIC), salt];
  const count = Math.max(1, Math.ceil(plain.length / chunk));
  for (let i = 0; i < count; i++) {
    const nonce = randomBytes(NONCE_BYTES);
    const piece = plain.subarray(i * chunk, (i + 1) * chunk);
    parts.push(nonce, aesGcmEncrypt(key, nonce, piece, chunkData(name, i, i === count - 1)));
  }
  return concatBytes(...parts);
}

export function openSnapshot(
  master: Uint8Array,
  name: string,
  sealed: Uint8Array,
  chunk = CHUNK,
): Uint8Array {
  if (MAGIC.some((byte, i) => sealed[i] !== byte)) throw new BackupError('damaged');
  const salt = sealed.subarray(MAGIC.length, MAGIC.length + SALT_BYTES);
  const key = fileKey(master, salt, 'db');
  const full = NONCE_BYTES + chunk + TAG_BYTES;
  const parts: Uint8Array[] = [];
  let at = MAGIC.length + SALT_BYTES;
  try {
    for (let i = 0; ; i++) {
      const piece = sealed.subarray(at, at + full);
      at += piece.length;
      const last = at >= sealed.length;
      parts.push(
        aesGcmDecrypt(
          key,
          piece.subarray(0, NONCE_BYTES),
          piece.subarray(NONCE_BYTES),
          chunkData(name, i, last),
        ),
      );
      if (last) return concatBytes(...parts);
    }
  } catch {
    throw new BackupError('damaged');
  }
}

const passwordKey = (password: string, salt: Uint8Array, settings: Argon2Settings) =>
  argon2id(utf8(password.normalize('NFC')), salt, settings);

const wrapData = (userId: string, keyId: string) => utf8(`ma3an|backup|wrap|${userId}|${keyId}`);

export async function wrapKey(
  master: Uint8Array,
  keyId: string,
  userId: string,
  password: string,
  settings: Argon2Settings = BACKUP_ARGON2,
): Promise<Wrapped> {
  const salt = randomBytes(16);
  const nonce = randomBytes(NONCE_BYTES);
  const kek = await passwordKey(password, salt, settings);
  const sealed = aesGcmEncrypt(kek, nonce, master, wrapData(userId, keyId));
  return {
    keyId,
    kdf: { ...settings, salt: toBase64(salt) },
    wrappedKey: toBase64(concatBytes(nonce, sealed)),
  };
}

/** A wrong password fails the tag, so nothing needs to be stored to compare with. */
export async function unwrapKey(
  wrapped: Wrapped,
  userId: string,
  password: string,
): Promise<Uint8Array> {
  const { salt, ...settings } = wrapped.kdf;
  const bytes = fromBase64(wrapped.wrappedKey);
  const kek = await passwordKey(password, fromBase64(salt), settings);
  try {
    const master = aesGcmDecrypt(
      kek,
      bytes.subarray(0, NONCE_BYTES),
      bytes.subarray(NONCE_BYTES),
      wrapData(userId, wrapped.keyId),
    );
    if (master.length === KEY_BYTES) return master;
  } catch {
    // Falls through to the one answer.
  }
  throw new BackupError('password');
}

const within = (value: unknown, min: number, max: number) =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max;

/** The header is read before anything is proven, so its numbers are bounded. */
export function parseHeader(text: string): Header {
  let header: Partial<Header>;
  try {
    header = JSON.parse(text) as Partial<Header>;
  } catch {
    throw new BackupError('damaged');
  }
  if (typeof header?.format !== 'number') throw new BackupError('damaged');
  if (header.format > FORMAT) throw new BackupError('newer');
  const kdf = header.kdf;
  const whole =
    typeof header.keyId === 'string' &&
    typeof header.wrappedKey === 'string' &&
    typeof header.createdAt === 'string' &&
    typeof header.messages === 'number' &&
    typeof header.snapshot?.name === 'string' &&
    typeof header.snapshot.sha256 === 'string' &&
    typeof kdf?.salt === 'string' &&
    within(kdf.memoryKiB, 8, 256 * 1024) &&
    within(kdf.passes, 1, 10) &&
    within(kdf.lanes, 1, 4);
  if (!whole) throw new BackupError('damaged');
  return header as Header;
}
