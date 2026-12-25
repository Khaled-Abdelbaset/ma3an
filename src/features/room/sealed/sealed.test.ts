/**
 * Two phones and a server that only holds what it is given: what one seals the other opens, and
 * the server never has the words.
 */
import { openFile } from '@/features/crypto/envelope';
import { fromBase64, utf8 } from '@/features/crypto/bytes';
import { checkDeviceKey, startFresh } from '@/features/crypto/keys';

import type { Message } from '../types';
import { fetchPlain, sealBytes } from './files';
import { openMessages } from './messages';
import { sealing } from './sealing';

jest.mock('react-native-quick-crypto', () => jest.requireActual('crypto'));
jest.mock('@/features/crypto/primitives', () => ({
  ...jest.requireActual('@/features/crypto/primitives'),
  cryptoSupported: () => true,
}));
jest.mock('../local', () => ({
  roomStore: { epoch: () => 0, getValue: async () => null, setValue: async () => {} },
}));

let mockMe = 'ali';
const mockPhones = new Map<string, Map<string, string>>();
let mockPhone = 'ali';
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockPhones.get(mockPhone)?.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    const phone = mockPhones.get(mockPhone) ?? new Map();
    mockPhones.set(mockPhone, phone.set(key, value));
  },
}));

type Key = { keyId: string; publicKey: string; replaced: boolean; owner: string };
let mockKeys: Key[] = [];
jest.mock('@/features/crypto/api', () => ({
  loadKeys: async (userId: string) => mockKeys.filter((k) => k.owner === userId).reverse(),
  loadKeysById: async (ids: string[]) => mockKeys.filter((k) => ids.includes(k.keyId)),
  publishKey: async (keyId: string, publicKey: string) => {
    for (const k of mockKeys) if (k.owner === mockMe) k.replaced = true;
    const key = { keyId, publicKey, replaced: false, owner: mockMe };
    mockKeys.push(key);
    return key;
  },
}));

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: { id: mockMe } } } }) },
    from: () => ({
      select: () => ({
        eq: () => ({
          neq: (_: string, me: string) => ({
            maybeSingle: async () => ({
              data: { user_id: me === 'ali' ? 'bassma' : 'ali' },
              error: null,
            }),
          }),
        }),
      }),
    }),
  },
}));

function as(person: string, phone = person) {
  mockMe = person;
  mockPhone = phone;
}

async function sealedRow(text: string): Promise<Message> {
  const how = await sealing('room');
  if (how.mode !== 'sealed') throw new Error(how.mode);
  const { sealer } = how;
  return {
    id: 'm1',
    client_id: 'c1',
    space_id: 'room',
    sender_id: sealer.userId,
    kind: 'text',
    body: null,
    item_id: null,
    created_at: '2026-12-25T10:00:00Z',
    deleted_at: null,
    edited_at: null,
    pinned_at: null,
    pinned_by: null,
    reply_to: null,
    sealed: sealer.seal({ table: 'messages', spaceId: 'room', itemId: 'c1' }, 1, { text }),
    sender_key: sealer.senderKey,
    recipient_key: sealer.recipientKey,
    rev: 1,
  } as Message;
}

beforeEach(() => {
  mockKeys = [];
  mockPhones.clear();
});

async function both() {
  as('bassma');
  await checkDeviceKey('bassma');
  as('ali');
  await checkDeviceKey('ali');
}

it('waits while my partner has published no key', async () => {
  as('ali');
  expect(await sealing('room')).toMatchObject({ mode: 'refused', transient: true, reason: true });
});

it('what one seals, both can open, and the row holds no words', async () => {
  await both();
  const row = await sealedRow('أحبك');
  expect(JSON.stringify(row)).not.toContain('أحبك');
  expect((await openMessages([row]))[0]).toMatchObject({ body: 'أحبك', sealed: null });
  as('bassma');
  expect((await openMessages([row]))[0]).toMatchObject({ body: 'أحبك', sealed: null });
});

it('marks a row unreadable when it was moved or changed, never empty by accident', async () => {
  await both();
  const row = await sealedRow('hi');
  as('bassma');
  const [moved] = await openMessages([{ ...row, client_id: 'another' }]);
  expect(moved).toMatchObject({ unreadable: true, body: null });
});

it('refuses a replaced phone, and a new phone cannot open what was for the old one', async () => {
  await both();
  const row = await sealedRow('before');
  as('bassma', 'bassma-new');
  await startFresh('bassma');
  expect((await openMessages([row]))[0].unreadable).toBe(true);
  as('bassma');
  expect(await sealing('room')).toMatchObject({ mode: 'refused', transient: false });
});

it('a file travels encrypted and is checked after it is opened', async () => {
  const place = { spaceId: 'room', fileId: 'f1', variant: 'main' as const };
  const plain = utf8('the bytes of a photo');
  const sealed = sealBytes(place, plain.slice().buffer as ArrayBuffer);
  expect(openFile(fromBase64(sealed.key), place, new Uint8Array(sealed.bytes))).toEqual(plain);
  // A retry of the same file uses the same key: the first upload may still be there.
  expect(sealBytes(place, plain.slice().buffer as ArrayBuffer).key).toBe(sealed.key);

  globalThis.fetch = jest.fn(async () => ({
    ok: true,
    arrayBuffer: async () => sealed.bytes,
  })) as unknown as typeof fetch;
  const meta = { id: 'f1', key: sealed.key, sha256: sealed.sha256, bytes: sealed.size };
  expect(await fetchPlain('https://x', meta, 'room')).toEqual(plain);
  await expect(fetchPlain('https://x', { ...meta, sha256: '00' }, 'room')).rejects.toThrow();
});
