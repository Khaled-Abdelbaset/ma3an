/**
 * The Room key (PRIVACY_DESIGN.md §14): 32 random bytes for what stays on the server. Pure: keys
 * and bytes in, strings out.
 */
import { concatBytes, fromBase64, toBase64, utf8 } from './bytes';
import {
  aesGcmDecrypt,
  aesGcmEncrypt,
  hkdfSha256,
  hmacSha256,
  KEY_BYTES,
  NONCE_BYTES,
  randomBytes,
  TAG_BYTES,
} from './primitives';

export type RoomTable =
  | 'special_dates'
  | 'board_strokes'
  | 'statuses'
  | 'reactions'
  | 'nicknames'
  | 'spaces'
  | 'room_locks'
  | 'memory_bodies'
  | 'sit_settings'
  | 'sit_items'
  | 'sit_promises'
  | 'yearend_items';

/** Which row a value belongs to. A nickname's row is its writer; the name and lock, the Room. */
export type RoomContext = { table: RoomTable; spaceId: string; rowId: string; epoch: number };

const VERSION = 1;
const SALT_BYTES = 32;
const BLOCK = 256;

function seal(secret: Uint8Array, info: string, aad: string, plain: Uint8Array): string {
  const salt = randomBytes(SALT_BYTES);
  const nonce = randomBytes(NONCE_BYTES);
  const key = hkdfSha256(secret, salt, utf8(info));
  return toBase64(
    concatBytes(
      new Uint8Array([VERSION]),
      salt,
      nonce,
      aesGcmEncrypt(key, nonce, plain, utf8(aad)),
    ),
  );
}

function open(secret: Uint8Array, info: string, aad: string, sealed: string): Uint8Array {
  const bytes = fromBase64(sealed);
  const head = 1 + SALT_BYTES + NONCE_BYTES;
  if (bytes[0] !== VERSION || bytes.length < head + TAG_BYTES) throw new Error('bad envelope');
  const key = hkdfSha256(secret, bytes.slice(1, 1 + SALT_BYTES), utf8(info));
  return aesGcmDecrypt(key, bytes.slice(1 + SALT_BYTES, head), bytes.slice(head), utf8(aad));
}

const VALUE_INFO = 'ma3an/room/v1';
const valueAad = ({ table, spaceId, rowId, epoch }: RoomContext) =>
  ['ma3an', 'room', table, spaceId, rowId, epoch].join('|');

export function sealRoomValue(roomKey: string, context: RoomContext, value: object): string {
  const json = utf8(JSON.stringify(value));
  const padded = new Uint8Array(Math.ceil(json.length / BLOCK) * BLOCK).fill(32);
  padded.set(json);
  return seal(fromBase64(roomKey), VALUE_INFO, valueAad(context), padded);
}

/** Throws for a wrong key, a changed value, or one moved from another row or epoch. */
export function openRoomValue<T>(roomKey: string, context: RoomContext, sealed: string): T {
  const plain = open(fromBase64(roomKey), VALUE_INFO, valueAad(context), sealed);
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}

export function newRoomKey(): string {
  return toBase64(randomBytes(KEY_BYTES));
}

export type WrapContext = {
  spaceId: string;
  epoch: number;
  senderKey: string;
  recipientKey: string;
};

const WRAP_INFO = 'ma3an/room-key/v1';
const wrapAad = ({ spaceId, epoch, senderKey, recipientKey }: WrapContext) =>
  ['ma3an', 'room-key', spaceId, epoch, senderKey, recipientKey].join('|');

/** The Room key for the other phone, with the pair secret of the two phone keys. */
export function wrapRoomKey(secret: Uint8Array, context: WrapContext, roomKey: string): string {
  return seal(secret, WRAP_INFO, wrapAad(context), fromBase64(roomKey));
}

export function unwrapRoomKey(secret: Uint8Array, context: WrapContext, wrapped: string): string {
  const key = open(secret, WRAP_INFO, wrapAad(context), wrapped);
  if (key.length !== KEY_BYTES) throw new Error('bad room key');
  return toBase64(key);
}

/**
 * What the server is given instead of the date: it hashes and counts tries, and cannot guess the
 * date without the lock secret, which travels sealed beside the question.
 */
export function lockProof(lockSecret: string, spaceId: string, answer: string): string {
  const mac = hmacSha256(fromBase64(lockSecret), utf8(`lock|${spaceId}|${answer}`));
  return Array.from(mac, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
