// The library is native. It follows Node's crypto API, so Node stands in for it here: this checks
// our use of the API (formats, tags, headers), not the library on a phone.
import { fromBase64, toBase64, utf8 } from './bytes';
import {
  aesGcmDecrypt,
  aesGcmEncrypt,
  argon2id,
  generateKeyPair,
  hkdfSha256,
  NONCE_BYTES,
  randomBytes,
  sharedSecret,
} from './primitives';
import { safetyCode } from './safety';

jest.mock('react-native-quick-crypto', () => jest.requireActual('crypto'));

const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
const unhex = (text: string) =>
  new Uint8Array((text.match(/../g) ?? []).map((pair) => parseInt(pair, 16)));

it('base64 round trip', () => {
  const bytes = randomBytes(1000);
  expect(fromBase64(toBase64(bytes))).toEqual(bytes);
});

it('X25519 matches the RFC 7748 test vector', () => {
  const alice = unhex('77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a');
  const bob = unhex('de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f');
  expect(hex(sharedSecret(alice, bob))).toBe(
    '4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742',
  );
});

it('two generated pairs agree on one secret', () => {
  const a = generateKeyPair();
  const b = generateKeyPair();
  expect(a.publicKey).toHaveLength(32);
  expect(a.privateKey).toHaveLength(32);
  expect(sharedSecret(a.privateKey, b.publicKey)).toEqual(sharedSecret(b.privateKey, a.publicKey));
});

it('refuses a public key that gives no secret', () => {
  expect(() => sharedSecret(generateKeyPair().privateKey, new Uint8Array(32))).toThrow();
});

it('HKDF matches RFC 5869 case 1', () => {
  const okm = hkdfSha256(
    unhex('0b'.repeat(22)),
    unhex('000102030405060708090a0b0c'),
    unhex('f0f1f2f3f4f5f6f7f8f9'),
    42,
  );
  expect(hex(okm)).toBe(
    '3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865',
  );
});

describe('AES-256-GCM', () => {
  const key = randomBytes(32);
  const nonce = randomBytes(NONCE_BYTES);
  const aad = utf8('ma3an|1|messages');
  const sealed = aesGcmEncrypt(key, nonce, utf8('سلام'), aad);

  it('opens what it sealed, with a 16-byte tag', () => {
    expect(sealed).toHaveLength(utf8('سلام').length + 16);
    expect(aesGcmDecrypt(key, nonce, sealed, aad)).toEqual(utf8('سلام'));
  });

  it('refuses other additional data, another key, and a changed or short value', () => {
    expect(() => aesGcmDecrypt(key, nonce, sealed, utf8('ma3an|1|sounds'))).toThrow();
    expect(() => aesGcmDecrypt(randomBytes(32), nonce, sealed, aad)).toThrow();
    const changed = new Uint8Array(sealed);
    changed[0] ^= 1;
    expect(() => aesGcmDecrypt(key, nonce, changed, aad)).toThrow();
    expect(() => aesGcmDecrypt(key, nonce, sealed.slice(0, 10), aad)).toThrow();
  });
});

it('Argon2id gives the same key for the same password and salt only', async () => {
  const settings = { memoryKiB: 64, passes: 1, lanes: 1 };
  const salt = randomBytes(16);
  const one = await argon2id(utf8('password one'), salt, settings);
  expect(one).toHaveLength(32);
  expect(await argon2id(utf8('password one'), salt, settings)).toEqual(one);
  expect(await argon2id(utf8('password two'), salt, settings)).not.toEqual(one);
});

it('the safety code is 30 digits, the same from either side', async () => {
  const a = generateKeyPair().publicKey;
  const b = generateKeyPair().publicKey;
  const code = await safetyCode(a, b);
  expect(code.join('')).toMatch(/^\d{30}$/);
  expect(await safetyCode(b, a)).toEqual(code);
  expect(await safetyCode(a, generateKeyPair().publicKey)).not.toEqual(code);
});
