import { fromBase64 } from './bytes';
import { randomBytes } from './primitives';
import {
  lockProof,
  newRoomKey,
  openRoomValue,
  sealRoomValue,
  unwrapRoomKey,
  wrapRoomKey,
  type RoomContext,
} from './room-key';

jest.mock('react-native-quick-crypto', () => jest.requireActual('crypto'));

const key = newRoomKey();
const context: RoomContext = { table: 'special_dates', spaceId: 's', rowId: 'r', epoch: 1 };

describe('Room values', () => {
  const sealed = sealRoomValue(key, context, { title: 'يوم اللقاء' });

  it('opens what it sealed', () => {
    expect(openRoomValue(key, context, sealed)).toEqual({ title: 'يوم اللقاء' });
    expect(new TextDecoder().decode(fromBase64(sealed))).not.toContain('title');
  });

  it('refuses another key, row, table, Room or epoch', () => {
    expect(() => openRoomValue(newRoomKey(), context, sealed)).toThrow();
    for (const other of [
      { rowId: 'x' },
      { table: 'statuses' as const },
      { spaceId: 'x' },
      { epoch: 2 },
    ]) {
      expect(() => openRoomValue(key, { ...context, ...other }, sealed)).toThrow();
    }
  });
});

describe('the Room key on its way to the other phone', () => {
  const pair = randomBytes(32);
  const wrap = { spaceId: 's', epoch: 1, senderKey: 'a', recipientKey: 'b' };

  it('opens only with the same pair and the same place', () => {
    const wrapped = wrapRoomKey(pair, wrap, key);
    expect(unwrapRoomKey(pair, wrap, wrapped)).toBe(key);
    expect(() => unwrapRoomKey(randomBytes(32), wrap, wrapped)).toThrow();
    expect(() => unwrapRoomKey(pair, { ...wrap, epoch: 2 }, wrapped)).toThrow();
  });
});

describe('the lock proof', () => {
  it('is the same for the same date, and another for any other', () => {
    const proof = lockProof(key, 's', '2024-05-01');
    expect(proof).toMatch(/^[0-9a-f]{64}$/);
    expect(lockProof(key, 's', '2024-05-01')).toBe(proof);
    expect(lockProof(key, 's', '2024-05-02')).not.toBe(proof);
    expect(lockProof(key, 'other', '2024-05-01')).not.toBe(proof);
    expect(lockProof(newRoomKey(), 's', '2024-05-01')).not.toBe(proof);
  });
});
