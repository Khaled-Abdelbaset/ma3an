/** The safety code two people compare to see that the server gave each the other's real key. */
import { compareBytes, concatBytes, utf8 } from './bytes';
import { pbkdf2Sha256 } from './primitives';

/**
 * Deliberately slow: 30 digits can be attacked by trying many keys until two codes match, and
 * each try has to pay this.
 */
const ITERATIONS = 100_000;

/** 30 digits in six groups of five, the same whichever phone computes it. */
export async function safetyCode(a: Uint8Array, b: Uint8Array): Promise<string[]> {
  const [first, second] = compareBytes(a, b) <= 0 ? [a, b] : [b, a];
  const bytes = await pbkdf2Sha256(
    concatBytes(first, second),
    utf8('ma3an/safety/v1'),
    ITERATIONS,
    30,
  );
  return Array.from({ length: 6 }, (_, group) => {
    let value = 0;
    for (let i = 0; i < 5; i++) value = value * 256 + bytes[group * 5 + i];
    return String(value % 100_000).padStart(5, '0');
  });
}
