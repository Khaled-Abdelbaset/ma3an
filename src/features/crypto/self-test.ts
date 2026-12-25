/**
 * The spike PRIVACY_DESIGN.md §2 asks for, run on a real phone from the design screen: do X25519,
 * HKDF, AES-GCM and Argon2id work in this build, and how long does Argon2id take?
 */
import { utf8 } from './bytes';
import {
  aesGcmDecrypt,
  aesGcmEncrypt,
  argon2id,
  cryptoSupported,
  generateKeyPair,
  hkdfSha256,
  NONCE_BYTES,
  randomBytes,
  sharedSecret,
} from './primitives';

export async function runSelfTest(): Promise<string> {
  if (!cryptoSupported()) return 'This build has no crypto modules: make a new build.';
  try {
    const a = generateKeyPair();
    const b = generateKeyPair();
    const salt = randomBytes(32);
    const info = utf8('ma3an/self-test');
    const keyA = hkdfSha256(sharedSecret(a.privateKey, b.publicKey), salt, info);
    const keyB = hkdfSha256(sharedSecret(b.privateKey, a.publicKey), salt, info);
    const nonce = randomBytes(NONCE_BYTES);
    const sealed = aesGcmEncrypt(keyA, nonce, utf8('سلام'), info);
    const opened = new TextDecoder().decode(aesGcmDecrypt(keyB, nonce, sealed, info));
    if (opened !== 'سلام') return 'FAILED: the text did not come back.';
    const started = Date.now();
    await argon2id(utf8('self test password'), randomBytes(16));
    return `OK. X25519, HKDF and AES-GCM work. Argon2id took ${Date.now() - started} ms.`;
  } catch (e) {
    return `FAILED: ${(e as Error).message}`;
  }
}
