import {
  findKey,
  parseKeyring,
  partnerKeyChanged,
  startAction,
  withNewKey,
  type DeviceKey,
  type Keyring,
  type ServerKey,
} from './logic';

const key = (keyId: string): DeviceKey => ({ keyId, publicKey: 'pub', privateKey: 'priv' });
const ring = (keyId: string, replaces: string | null = null): Keyring => ({
  v: 1,
  current: key(keyId),
  earlier: [],
  replaces,
});
const server = (keyId: string, replaced = false): ServerKey => ({
  keyId,
  publicKey: 'pub',
  replaced,
});

// The table of PRIVACY_DESIGN.md §3.4.
describe('startAction', () => {
  it('makes a key when there is none anywhere', () => {
    expect(startAction(null, [])).toBe('create');
  });
  it('is ready when the phone has the current key', () => {
    expect(startAction(ring('a'), [server('a')])).toBe('ready');
  });
  it('asks on a new phone or reinstall, publishing nothing', () => {
    expect(startAction(null, [server('a')])).toBe('choose');
  });
  it('says so when a newer key exists', () => {
    expect(startAction(ring('a'), [server('b'), server('a', true)])).toBe('replaced');
  });
  it('publishes a key that did not reach the server', () => {
    expect(startAction(ring('a'), [])).toBe('publish');
    expect(startAction(ring('b', 'a'), [server('a')])).toBe('publish');
  });
  it('does not let an unpublished key take over one made since', () => {
    expect(startAction(ring('b', 'a'), [server('c'), server('a', true)])).toBe('choose');
  });
});

describe('withNewKey', () => {
  it('keeps published keys for old items and remembers what it replaces', () => {
    const next = withNewKey(ring('a'), key('b'), [server('a')]);
    expect(next.replaces).toBe('a');
    expect(next.earlier.map((k) => k.keyId)).toEqual(['a']);
    expect(findKey(next, 'a')).toEqual(key('a'));
  });
  it('drops a key that was never published', () => {
    expect(withNewKey(ring('a'), key('b'), []).earlier).toEqual([]);
  });
});

describe('parseKeyring', () => {
  it('reads back what was stored', () => {
    expect(parseKeyring(JSON.stringify(ring('a')))).toEqual(ring('a'));
  });
  it.each([null, '', 'nonsense', '{}', '{"v":1,"current":{},"earlier":[]}'])(
    'gives null for %s',
    (raw) => expect(parseKeyring(raw)).toBeNull(),
  );
});

it('partnerKeyChanged only for a second, different key', () => {
  expect(partnerKeyChanged(null, 'a')).toBe(false);
  expect(partnerKeyChanged('a', null)).toBe(false);
  expect(partnerKeyChanged('a', 'a')).toBe(false);
  expect(partnerKeyChanged('a', 'b')).toBe(true);
});
