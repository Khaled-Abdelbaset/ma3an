import {
  FILE_OVERHEAD,
  openFile,
  openPayload,
  sealFile,
  sealPayload,
  type ItemContext,
  type Keys,
} from './envelope';
import { fromBase64, utf8 } from './bytes';
import { randomBytes } from './primitives';

jest.mock('react-native-quick-crypto', () => jest.requireActual('crypto'));

const keys: Keys = { senderKey: 'k1', recipientKey: 'k2', secret: randomBytes(32) };
const context: ItemContext = { table: 'messages', spaceId: 's', senderId: 'u', itemId: 'c' };

describe('message envelope', () => {
  const sealed = sealPayload(keys, context, 1, { text: 'أحبك' });

  it('opens what it sealed, without the words showing', () => {
    expect(openPayload(keys, context, 1, sealed)).toEqual({ v: 1, text: 'أحبك' });
    expect(new TextDecoder().decode(fromBase64(sealed))).not.toContain('أحبك');
  });

  it('pads, so short and longer words look the same size', () => {
    expect(sealPayload(keys, context, 1, { text: 'a' })).toHaveLength(
      sealPayload(keys, context, 1, { text: 'a'.repeat(100) }).length,
    );
  });

  it.each([
    ['another table', { ...context, table: 'room_sounds' as const }, 1],
    ['another Room', { ...context, spaceId: 'x' }, 1],
    ['another sender', { ...context, senderId: 'x' }, 1],
    ['another item', { ...context, itemId: 'x' }, 1],
    ['an older version', context, 2],
  ])('refuses a value moved to %s', (_, where, rev) => {
    expect(() => openPayload(keys, where, rev, sealed)).toThrow();
  });

  it('refuses another key or other key ids', () => {
    expect(() => openPayload({ ...keys, secret: randomBytes(32) }, context, 1, sealed)).toThrow();
    expect(() => openPayload({ ...keys, recipientKey: 'k3' }, context, 1, sealed)).toThrow();
  });
});

describe('file format', () => {
  const key = randomBytes(32);
  const place = { spaceId: 's', fileId: 'f', variant: 'main' as const };
  const sealed = sealFile(key, place, utf8('a photo'));

  it('round trip, with the documented overhead', () => {
    expect(sealed).toHaveLength(utf8('a photo').length + FILE_OVERHEAD);
    expect(FILE_OVERHEAD).toBe(33);
    expect(openFile(key, place, sealed)).toEqual(utf8('a photo'));
  });

  it('refuses the thumbnail in place of the photo, and a plain file', () => {
    expect(() => openFile(key, { ...place, variant: 'thumb' }, sealed)).toThrow();
    expect(() => openFile(key, place, utf8('a plain jpeg file, long enough to pass'))).toThrow();
  });
});
