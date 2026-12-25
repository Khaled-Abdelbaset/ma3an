// Node's crypto stands in for the native library, as in crypto/primitives.test.ts.
import { utf8 } from '@/features/crypto/bytes';

import { openSnapshot, parseHeader, sealSnapshot, unwrapKey, wrapKey } from './format';

jest.mock('react-native-quick-crypto', () => jest.requireActual('crypto'));

const fast = { memoryKiB: 64, passes: 1, lanes: 1 };
const master = new Uint8Array(32).fill(7);
const plain = utf8('a chat that is longer than one tiny chunk of sixteen bytes');

it('opens a chunked snapshot, and refuses a cut, moved or renamed one', () => {
  const sealed = sealSnapshot(master, 'n', plain, 16);
  expect(openSnapshot(master, 'n', sealed, 16)).toEqual(plain);
  const header = 5 + 32;
  const full = 12 + 16 + 16;
  const cut = sealed.slice(0, header + full);
  const swapped = sealed.slice();
  swapped.set(sealed.slice(header + full, header + 2 * full), header);
  swapped.set(sealed.slice(header, header + full), header + full);
  for (const bad of [cut, swapped, sealed.slice(0, -1)]) {
    expect(() => openSnapshot(master, 'n', bad, 16)).toThrow('backup:damaged');
  }
  expect(() => openSnapshot(master, 'other', sealed, 16)).toThrow('backup:damaged');
});

it('unwraps the key with the password only, for that account only', async () => {
  const wrapped = await wrapKey(master, 'k1', 'u1', 'correct horse', fast);
  await expect(unwrapKey(wrapped, 'u1', 'correct horse')).resolves.toEqual(master);
  await expect(unwrapKey(wrapped, 'u1', 'wrong horse')).rejects.toMatchObject({
    code: 'password',
  });
  await expect(unwrapKey(wrapped, 'u2', 'correct horse')).rejects.toMatchObject({
    code: 'password',
  });
});

it('refuses a newer or a damaged header', () => {
  expect(() => parseHeader('{"format":2}')).toThrow('backup:newer');
  expect(() => parseHeader('nonsense')).toThrow('backup:damaged');
  expect(() => parseHeader(JSON.stringify({ format: 1, kdf: { memoryKiB: 1e9 } }))).toThrow(
    'backup:damaged',
  );
});
