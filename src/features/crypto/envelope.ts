/**
 * The two encrypted formats (PRIVACY_DESIGN.md §5.1 and §5.2). Pure: keys and bytes in, bytes out.
 */
import { concatBytes, fromBase64, toBase64, utf8 } from './bytes';
import {
  aesGcmDecrypt,
  aesGcmEncrypt,
  hkdfSha256,
  NONCE_BYTES,
  randomBytes,
  sha256,
  TAG_BYTES,
} from './primitives';

/** What a file of an item needs to be opened and shown. Travels inside the sealed payload only. */
export type SealedFile = {
  id: string;
  /** Base64 of the file's own random key. */
  key: string;
  /** Hex SHA-256 of the plain bytes. */
  sha256: string;
  thumbSha256?: string;
  bytes: number;
  ms?: number;
  w?: number;
  h?: number;
  wave?: number[];
};

export type Payload = {
  v: 1;
  text?: string;
  /** A sticker's id. */
  sticker?: string;
  /** A sound's id. */
  sound?: string;
  file?: SealedFile;
  /** A link preview card. */
  preview?: unknown;
  /** The name of a sound of our own. */
  name?: string;
  /** A voice secret, base64, and its length. */
  audio?: string;
  ms?: number;
};

/** Which row a sealed value belongs to: the server cannot move it anywhere else. */
export type ItemContext = {
  table: 'messages' | 'scheduled_messages' | 'room_secrets' | 'room_sounds' | 'space_stickers';
  spaceId: string;
  senderId: string;
  /** `client_id` of a message, the schedule's id, else the row's id. */
  itemId: string;
};

const VERSION = 1;
const SALT_BYTES = 32;
/** The padded length is a multiple of this, so the length says less. */
const BLOCK = 256;
const ITEM_INFO = 'ma3an/item/v1';

function aad(context: ItemContext, senderKey: string, recipientKey: string, rev: number) {
  const { table, spaceId, senderId, itemId } = context;
  return utf8(
    ['ma3an', VERSION, table, spaceId, senderId, itemId, senderKey, recipientKey, rev].join('|'),
  );
}

export type Keys = {
  senderKey: string;
  recipientKey: string;
  /** The pair secret of the two keys. */
  secret: Uint8Array;
};

export function sealPayload(
  keys: Keys,
  context: ItemContext,
  rev: number,
  payload: Omit<Payload, 'v'>,
): string {
  const json = utf8(JSON.stringify({ v: VERSION, ...payload }));
  // Spaces after the JSON: parsing ignores them.
  const padded = new Uint8Array(Math.ceil(json.length / BLOCK) * BLOCK).fill(32);
  padded.set(json);
  const salt = randomBytes(SALT_BYTES);
  const nonce = randomBytes(NONCE_BYTES);
  const key = hkdfSha256(keys.secret, salt, utf8(ITEM_INFO));
  const sealed = aesGcmEncrypt(
    key,
    nonce,
    padded,
    aad(context, keys.senderKey, keys.recipientKey, rev),
  );
  return toBase64(concatBytes(new Uint8Array([VERSION]), salt, nonce, sealed));
}

/** Throws for a wrong key, a changed value, or a value moved from another row or version. */
export function openPayload(
  keys: Keys,
  context: ItemContext,
  rev: number,
  sealed: string,
): Payload {
  const bytes = fromBase64(sealed);
  const head = 1 + SALT_BYTES + NONCE_BYTES;
  if (bytes[0] !== VERSION || bytes.length < head + TAG_BYTES) throw new Error('bad envelope');
  const salt = bytes.slice(1, 1 + SALT_BYTES);
  const nonce = bytes.slice(1 + SALT_BYTES, head);
  const key = hkdfSha256(keys.secret, salt, utf8(ITEM_INFO));
  const plain = aesGcmDecrypt(
    key,
    nonce,
    bytes.slice(head),
    aad(context, keys.senderKey, keys.recipientKey, rev),
  );
  const payload = JSON.parse(new TextDecoder().decode(plain)) as Payload;
  if (payload.v !== VERSION) throw new Error('newer payload');
  return payload;
}

const MAGIC = [0x4d, 0x41, 0x33, 0x46, VERSION]; // "MA3F", version 1
/** What encryption adds to a file. */
export const FILE_OVERHEAD = MAGIC.length + NONCE_BYTES + TAG_BYTES;

export type FilePlace = { spaceId: string; fileId: string; variant: 'main' | 'thumb' };

const fileAad = ({ spaceId, fileId, variant }: FilePlace) =>
  utf8(['ma3an', 'file', spaceId, fileId, variant].join('|'));

export function sealFile(key: Uint8Array, place: FilePlace, plain: Uint8Array): Uint8Array {
  const nonce = randomBytes(NONCE_BYTES);
  return concatBytes(
    new Uint8Array(MAGIC),
    nonce,
    aesGcmEncrypt(key, nonce, plain, fileAad(place)),
  );
}

export function openFile(key: Uint8Array, place: FilePlace, sealed: Uint8Array): Uint8Array {
  if (sealed.length < FILE_OVERHEAD || MAGIC.some((byte, i) => sealed[i] !== byte)) {
    throw new Error('not a sealed file');
  }
  const head = MAGIC.length + NONCE_BYTES;
  return aesGcmDecrypt(key, sealed.slice(MAGIC.length, head), sealed.slice(head), fileAad(place));
}

export function hashHex(bytes: Uint8Array): string {
  return Array.from(sha256(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
