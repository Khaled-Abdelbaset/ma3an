/**
 * The only file that talks to the crypto library (react-native-quick-crypto, PRIVACY_DESIGN.md §2),
 * so changing library touches one place. Everything in and out is plain bytes.
 *
 * The native modules are asked for only when first used: a build made before they were added
 * still runs, with `cryptoSupported()` false.
 */
import { requireOptionalNativeModule } from 'expo';
import { TurboModuleRegistry } from 'react-native';

import { concatBytes } from './bytes';

type Lib = typeof import('react-native-quick-crypto').default;

export const KEY_BYTES = 32;
export const NONCE_BYTES = 12;
export const TAG_BYTES = 16;

/** The fixed DER headers in front of a raw X25519 key (RFC 8410). */
const SPKI_HEADER = [0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x6e, 0x03, 0x21, 0x00];
const PKCS8_HEADER = [
  0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x6e, 0x04, 0x22, 0x04, 0x20,
];

export function cryptoSupported(): boolean {
  return !!(
    TurboModuleRegistry.get('NitroModules') &&
    TurboModuleRegistry.get('QuickBase64') &&
    requireOptionalNativeModule('ExpoSecureStore')
  );
}

function lib(): Lib {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('react-native-quick-crypto') as Lib;
}

/** A copy that owns its memory: the library hands out Buffers and reads whole ArrayBuffers. */
const own = (bytes: ArrayLike<number>) => new Uint8Array(bytes);

export function randomBytes(length: number): Uint8Array {
  return own(lib().randomBytes(length));
}

export function sha256(data: Uint8Array): Uint8Array {
  return own(lib().createHash('sha256').update(own(data)).digest() as Uint8Array);
}

export type KeyPair = { publicKey: Uint8Array; privateKey: Uint8Array };

export function generateKeyPair(): KeyPair {
  const pair = lib().generateKeyPairSync('x25519') as unknown as {
    publicKey: { export(o: { format: 'der'; type: 'spki' }): Uint8Array };
    privateKey: { export(o: { format: 'der'; type: 'pkcs8' }): Uint8Array };
  };
  return {
    publicKey: own(pair.publicKey.export({ format: 'der', type: 'spki' })).slice(-KEY_BYTES),
    privateKey: own(pair.privateKey.export({ format: 'der', type: 'pkcs8' })).slice(-KEY_BYTES),
  };
}

/** X25519. Both sides get the same bytes; throws for a public key that gives no secret. */
export function sharedSecret(privateKey: Uint8Array, publicKey: Uint8Array): Uint8Array {
  if (privateKey.length !== KEY_BYTES || publicKey.length !== KEY_BYTES) {
    throw new Error('bad key length');
  }
  const crypto = lib();
  const der = (header: number[], key: Uint8Array) => concatBytes(own(header), key) as never;
  return own(
    crypto.diffieHellman({
      privateKey: crypto.createPrivateKey({
        key: der(PKCS8_HEADER, privateKey),
        format: 'der',
        type: 'pkcs8',
      }),
      publicKey: crypto.createPublicKey({
        key: der(SPKI_HEADER, publicKey),
        format: 'der',
        type: 'spki',
      }),
    }) as Uint8Array,
  );
}

export function hkdfSha256(
  secret: Uint8Array,
  salt: Uint8Array,
  info: Uint8Array,
  length = KEY_BYTES,
): Uint8Array {
  return own(
    new Uint8Array(
      lib().hkdfSync('sha256', own(secret), own(salt), own(info), length) as unknown as ArrayBuffer,
    ),
  );
}

export function hmacSha256(key: Uint8Array, data: Uint8Array): Uint8Array {
  return own(lib().createHmac('sha256', own(key)).update(own(data)).digest() as Uint8Array);
}

/** AES-256-GCM. Returns the ciphertext followed by the 16-byte tag. */
export function aesGcmEncrypt(
  key: Uint8Array,
  nonce: Uint8Array,
  plain: Uint8Array,
  aad: Uint8Array,
): Uint8Array {
  const cipher = lib().createCipheriv('aes-256-gcm', own(key), own(nonce));
  cipher.setAAD(own(aad) as never);
  const body = [cipher.update(own(plain)) as Uint8Array, cipher.final() as Uint8Array];
  return concatBytes(own(body[0]), own(body[1]), own(cipher.getAuthTag()));
}

/** Throws when the key, nonce, additional data or any byte of the sealed value is wrong. */
export function aesGcmDecrypt(
  key: Uint8Array,
  nonce: Uint8Array,
  sealed: Uint8Array,
  aad: Uint8Array,
): Uint8Array {
  if (sealed.length < TAG_BYTES) throw new Error('too short');
  const decipher = lib().createDecipheriv('aes-256-gcm', own(key), own(nonce), {
    authTagLength: TAG_BYTES,
  } as never);
  decipher.setAAD(own(aad) as never);
  decipher.setAuthTag(own(sealed.subarray(sealed.length - TAG_BYTES)) as never);
  const head = own(
    decipher.update(own(sealed.subarray(0, sealed.length - TAG_BYTES))) as Uint8Array,
  );
  return concatBytes(head, own(decipher.final() as Uint8Array));
}

/** Off the JS thread. Used where guessing must be slowed down and HKDF would be too cheap. */
export function pbkdf2Sha256(
  password: Uint8Array,
  salt: Uint8Array,
  iterations: number,
  length: number,
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    lib().pbkdf2(own(password), own(salt), iterations, length, 'sha256', (error, derived) => {
      if (error || !derived) reject(error ?? new Error('pbkdf2 failed'));
      else resolve(own(derived as Uint8Array));
    });
  });
}

export type Argon2Settings = { memoryKiB: number; passes: number; lanes: number };

/** The backup password's starting values (PRIVACY_DESIGN.md §4). */
export const BACKUP_ARGON2: Argon2Settings = { memoryKiB: 64 * 1024, passes: 3, lanes: 1 };

export function argon2id(
  password: Uint8Array,
  salt: Uint8Array,
  settings: Argon2Settings = BACKUP_ARGON2,
  length = KEY_BYTES,
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const params = {
      message: own(password),
      nonce: own(salt),
      parallelism: settings.lanes,
      tagLength: length,
      memory: settings.memoryKiB,
      passes: settings.passes,
    };
    lib().argon2('argon2id', params as never, (error: Error | null, derived: unknown) => {
      if (error) reject(error);
      else resolve(own(derived as Uint8Array));
    });
  });
}
