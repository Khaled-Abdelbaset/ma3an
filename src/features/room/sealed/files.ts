/**
 * Encrypted files: each has its own random key, which travels inside the sealed item and is kept
 * beside the phone's copy, so the file can be downloaded and opened at any later time.
 */
import { fromBase64, toBase64 } from '@/features/crypto/bytes';
import {
  hashHex,
  openFile,
  sealFile,
  type FilePlace,
  type SealedFile,
} from '@/features/crypto/envelope';
import { KEY_BYTES, randomBytes } from '@/features/crypto/primitives';

import { roomStore } from '../local';
import type { Scope } from '../local/types';
import { fileKeyKey } from '../local/row';

/** Also without the phone's copy, and before its write has finished. */
const known = new Map<string, SealedFile>();

export async function rememberFile(scope: Scope, file: SealedFile): Promise<void> {
  known.set(`${scope.userId}:${file.id}`, file);
  await roomStore.setValue(scope, fileKeyKey(file.id), file, roomStore.epoch());
}

/** Null for a file that is not encrypted (or one this phone could not open). */
export async function fileMeta(scope: Scope, id: string): Promise<SealedFile | null> {
  return (
    known.get(`${scope.userId}:${id}`) ??
    (await roomStore.getValue<SealedFile>(scope, fileKeyKey(id)))
  );
}

/**
 * One key per file id for the life of the app: a retry finds the first upload still there, and it
 * must open with the key the message carries.
 */
const keys = new Map<string, Uint8Array>();

export function fileKey(id: string): Uint8Array {
  const key = keys.get(id) ?? randomBytes(KEY_BYTES);
  keys.set(id, key);
  return key;
}

export type Sealed = { bytes: ArrayBuffer; sha256: string; size: number; key: string };

export function sealBytes(place: FilePlace, plain: ArrayBuffer): Sealed {
  const key = fileKey(place.fileId);
  const data = new Uint8Array(plain);
  const sealed = sealFile(key, place, data);
  return {
    bytes: sealed.buffer as ArrayBuffer,
    sha256: hashHex(data),
    size: data.length,
    key: toBase64(key),
  };
}

/** Downloads an encrypted file and opens it, checking it is the one the sender sealed. */
export async function fetchPlain(
  url: string,
  file: SealedFile,
  spaceId: string,
  variant: FilePlace['variant'] = 'main',
): Promise<Uint8Array> {
  const response = await fetch(url);
  if (response.ok === false) throw new Error('download failed');
  const sealed = new Uint8Array(await response.arrayBuffer());
  const plain = openFile(fromBase64(file.key), { spaceId, fileId: file.id, variant }, sealed);
  const expected = variant === 'thumb' ? file.thumbSha256 : file.sha256;
  if (hashHex(plain) !== expected) throw new Error('file does not match');
  return plain;
}

/**
 * Keeps the opened file under `name` in the phone's copy and returns where it is: the copy, or a
 * cache file in a build that cannot keep one.
 */
export async function keepSealedFile(
  scope: Scope,
  name: string,
  url: string,
  file: SealedFile,
  variant: FilePlace['variant'] = 'main',
): Promise<string> {
  const epoch = roomStore.epoch();
  const plain = await fetchPlain(url, file, scope.spaceId, variant);
  const { File, Paths } = await import('expo-file-system');
  const temp = new File(Paths.cache, name.replace(/[/\\]/g, '_'));
  if (temp.exists) temp.delete();
  temp.write(plain);
  const kept = await roomStore.saveFile(scope, name, temp.uri, epoch);
  if (!kept) return temp.uri;
  temp.delete();
  return kept;
}
