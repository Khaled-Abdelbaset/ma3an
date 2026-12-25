import { checkDeviceKey, pairSecret, sealingKeys, startFresh } from './keys';
import type { ServerKey } from './logic';
import { loadKeyring } from './store';

jest.mock('react-native-quick-crypto', () => jest.requireActual('crypto'));
jest.mock('./primitives', () => ({
  ...jest.requireActual('./primitives'),
  cryptoSupported: () => true,
}));

// One secure store per "phone", and one server.
let mockPhone = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockPhone.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockPhone.set(key, value),
}));

const mockServer = new Map<string, ServerKey[]>();
let mockOnline = true;
/** Who publishes: the signed-in person of the current call. */
let mockMe = 'me';
jest.mock('./api', () => ({
  loadKeys: async (userId: string) => {
    if (!mockOnline) throw new Error('offline');
    return (mockServer.get(userId) ?? []).map((k) => ({ ...k }));
  },
  publishKey: async (keyId: string, publicKey: string) => {
    if (!mockOnline) throw new Error('offline');
    const rows = mockServer.get(mockMe) ?? [];
    const known = rows.find((k) => k.keyId === keyId);
    if (known) return known;
    for (const row of rows) row.replaced = true;
    const row = { keyId, publicKey, replaced: false };
    mockServer.set(mockMe, [row, ...rows]);
    return row;
  },
}));

beforeEach(() => {
  mockPhone = new Map();
  mockServer.clear();
  mockOnline = true;
  mockMe = 'me';
});

it('makes and publishes one key, even when checked twice at once', async () => {
  const [one, two] = await Promise.all([checkDeviceKey('me'), checkDeviceKey('me')]);
  expect(one.state).toBe('ready');
  expect(two).toEqual(one);
  expect(mockServer.get('me')).toHaveLength(1);
});

it('a new phone publishes nothing until start fresh; then the old phone says so', async () => {
  await checkDeviceKey('me');
  const oldPhone = mockPhone;

  mockPhone = new Map();
  expect((await checkDeviceKey('me')).state).toBe('needsChoice');
  expect(mockServer.get('me')).toHaveLength(1);
  expect((await startFresh('me')).state).toBe('ready');
  expect(mockServer.get('me')).toHaveLength(2);

  mockPhone = oldPhone;
  expect((await checkDeviceKey('me')).state).toBe('replaced');
  expect(await sealingKeys('me', 'them')).toEqual({ ok: false, reason: 'replaced' });
});

it('start fresh that could not publish is finished later', async () => {
  await checkDeviceKey('me');
  mockPhone = new Map();
  const publish = jest.requireMock('./api') as { publishKey: unknown };
  const real = publish.publishKey;
  publish.publishKey = async () => {
    throw new Error('offline');
  };
  expect((await startFresh('me')).state).toBe('unavailable');
  publish.publishKey = real;
  expect((await checkDeviceKey('me')).state).toBe('ready');
});

it('says unavailable, and makes no key, when the server cannot be asked', async () => {
  mockOnline = false;
  expect((await checkDeviceKey('me')).state).toBe('unavailable');
  expect(await loadKeyring('me')).toBeNull();
});

it('both sides derive the same secret, and the partner without a key waits', async () => {
  expect(await sealingKeys('me', 'them')).toEqual({ ok: false, reason: 'noPartnerKey' });
  const myPhone = mockPhone;

  mockMe = 'them';
  mockPhone = new Map();
  const theirs = await sealingKeys('them', 'me');
  if (!theirs.ok) throw new Error(theirs.reason);

  mockMe = 'me';
  mockPhone = myPhone;
  const mine = await sealingKeys('me', 'them');
  if (!mine.ok) throw new Error(mine.reason);
  expect(mine.recipientKey).toBe(theirs.senderKey);
  expect(mine.secret).toEqual(theirs.secret);
  // What PB4 does to open an item: my key by id, their public key by id.
  const theirPublic = mockServer.get('them')![0].publicKey;
  expect(await pairSecret('me', mine.senderKey, theirPublic)).toEqual(mine.secret);
  expect(await pairSecret('me', 'no-such-key', theirPublic)).toBeNull();
});
