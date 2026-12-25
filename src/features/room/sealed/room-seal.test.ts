/**
 * Two phones and a server that holds only what it is given: the key goes from one to the other,
 * and what one seals for the Room the other opens.
 */
import { mergeKeyrings } from '@/features/backup/keyring';
import { checkDeviceKey, exportKeyring, startFresh } from '@/features/crypto/keys';

import { rotateRoomKey, shareRoomKey } from './room-actions';
import { forgetRoomState, openRoomRow, roomState, roomWriter } from './room-seal';

jest.mock('react-native-quick-crypto', () => jest.requireActual('crypto'));
jest.mock('@/features/crypto/primitives', () => ({
  ...jest.requireActual('@/features/crypto/primitives'),
  cryptoSupported: () => true,
}));
jest.mock('@/features/reactions/api', () => ({ reactionRowId: () => '' }));
jest.mock('../local', () => ({ roomStore: {} }));

let mockMe = 'ali';
let mockPhone = 'ali';
const mockPhones = new Map<string, Map<string, string>>();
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

type Row = Record<string, unknown>;
let mockSpace: Row = {};
let mockWraps: Row[] = [];
let mockMembers = ['ali', 'bee'];
jest.mock('@/lib/supabase', () => {
  const query = (rows: () => Row[]) => {
    const filters: ((row: Row) => boolean)[] = [];
    const found = () => rows().filter((row) => filters.every((keep) => keep(row)));
    const chain = {
      select: () => chain,
      eq: (column: string, value: unknown) => {
        filters.push((row) => row[column] === value);
        return chain;
      },
      neq: (column: string, value: unknown) => {
        filters.push((row) => row[column] !== value);
        return chain;
      },
      maybeSingle: async () => ({ data: found()[0] ?? null, error: null }),
      single: async () => ({ data: found()[0] ?? null, error: null }),
      then: (done: (value: unknown) => unknown) => done({ data: found(), error: null }),
    };
    return chain;
  };
  const rpc: Record<string, (args: Row) => unknown> = {
    put_room_key_wrap: (a) => {
      const partner = mockMembers.find((m) => m !== mockMe);
      mockWraps.push({
        space_id: 'room',
        epoch: a.p_epoch,
        user_id: partner,
        sender_id: mockMe,
        sender_key: a.p_sender_key,
        recipient_key: a.p_recipient_key,
        wrapped: a.p_wrapped,
      });
      mockSpace.key_epoch = a.p_epoch;
    },
    switch_room: () => {
      mockSpace.sealed_from = 'now';
    },
    next_room_epoch: () => {
      mockSpace.key_epoch = Number(mockSpace.key_epoch) + 1;
      mockSpace.key_stale = false;
    },
    room_lock_state: () => ({}),
  };
  return {
    supabase: {
      auth: { getSession: async () => ({ data: { session: { user: { id: mockMe } } } }) },
      rpc: async (name: string, args: Row) => ({ data: rpc[name](args) ?? null, error: null }),
      from: (table: string) =>
        query(() => {
          if (table === 'spaces') return [mockSpace];
          if (table === 'room_key_wraps') return mockWraps;
          return mockMembers.map((user_id) => ({ space_id: 'room', user_id }));
        }),
    },
  };
});

function as(person: string, phone = person) {
  mockMe = person;
  mockPhone = phone;
  forgetRoomState();
}

beforeEach(async () => {
  mockKeys = [];
  mockWraps = [];
  mockMembers = ['ali', 'bee'];
  mockPhones.clear();
  mockSpace = { id: 'room', owner_id: 'ali', key_epoch: 0, sealed_from: null };
  as('bee');
  await checkDeviceKey('bee');
  as('ali');
  await checkDeviceKey('ali');
});

async function sealDate() {
  const writer = await roomWriter('room', 'special_dates');
  if (writer.mode !== 'sealed') throw new Error(writer.mode);
  return { sealed: writer.seal('d1', { title: 'اللقاء' }), epoch: writer.epoch };
}
const openDate = (row: { sealed: string; epoch: number }) =>
  openRoomRow('room', 'special_dates', 'd1', row);

it('writes as before until the Room is switched', async () => {
  expect(await roomWriter('room', 'special_dates')).toEqual({ mode: 'plain' });
});

it('hands the key over, and each opens what the other sealed', async () => {
  await shareRoomKey('room');
  const row = await sealDate();
  expect(row.sealed).not.toContain('اللقاء');
  as('bee');
  expect(await openDate(row)).toEqual({ title: 'اللقاء' });
});

it('gives a new phone nothing until the other one says yes again', async () => {
  await shareRoomKey('room');
  const row = await sealDate();
  as('bee', 'bee-new');
  await startFresh('bee');
  expect(await openDate(row)).toBeNull();
  expect(await roomWriter('room', 'special_dates')).toEqual({ mode: 'locked' });
  as('ali');
  await shareRoomKey('room');
  // The newest wrap is the one for the new phone.
  mockWraps = mockWraps.slice(-1);
  as('bee', 'bee-new');
  expect(await openDate(row)).toEqual({ title: 'اللقاء' });
});

it('makes a new key after someone left, and keeps the old one for what it sealed', async () => {
  await shareRoomKey('room');
  const old = await sealDate();
  mockMembers = ['ali'];
  mockWraps = [];
  mockSpace.key_stale = true;
  forgetRoomState();
  expect(await roomWriter('room', 'special_dates')).toEqual({ mode: 'locked' });
  await rotateRoomKey('room');
  expect((await sealDate()).epoch).toBe(2);
  expect((await roomState('room')).key).toBeTruthy();
  expect(await openDate(old)).toEqual({ title: 'اللقاء' });
});

it('carries the Room keys through a backup', async () => {
  await shareRoomKey('room');
  const ring = await exportKeyring('ali');
  expect(ring?.rooms).toHaveLength(1);
  as('ali', 'ali-new');
  await startFresh('ali');
  const fresh = await exportKeyring('ali');
  expect(mergeKeyrings(fresh, ring!).rooms).toEqual(ring?.rooms);
});
