import { createUnlocks, isStillOpen, nextNine } from './unlock';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute).getTime();

const LOCK = { question: 'When did we first meet?', hasTime: false };

/** A phone's storage, which outlives the app: two `createUnlocks` over it are a restart. */
function fakeStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: async (key: string) => data.get(key) ?? null,
    setItem: async (key: string, value: string) => void data.set(key, value),
    removeItem: async (key: string) => void data.delete(key),
  };
}

async function start(storage = fakeStorage()) {
  const unlocks = createUnlocks(storage);
  await unlocks.load();
  return unlocks;
}

describe('nextNine', () => {
  it.each([
    ['in the evening', at(24, 22), at(25, 9)],
    ['just after midnight', at(25, 0, 1), at(25, 9)],
    ['a minute before nine', at(25, 8, 59), at(25, 9)],
    ['at nine exactly', at(25, 9), at(26, 9)],
    ['on the last day of the year', at(31, 12), new Date(2027, 0, 1, 9).getTime()],
  ])('is the next 9:00 %s', (_name, now, expected) => expect(nextNine(now)).toBe(expected));
});

describe('isStillOpen', () => {
  it('ends at nine, not after it', () => {
    expect(isStillOpen(at(25, 9), at(25, 8, 59))).toBe(true);
    expect(isStillOpen(at(25, 9), at(25, 9))).toBe(false);
  });
  it('does not last longer because the phone clock was turned back', () => {
    expect(isStillOpen(at(25, 9), at(20, 12))).toBe(false);
  });
});

describe('unlocks', () => {
  it('keeps each person and Room apart', async () => {
    const unlocks = await start();
    unlocks.unlock('a', 'room', LOCK, at(24, 12));
    expect(unlocks.isOpen('a', 'room', at(24, 13))).toBe(true);
    expect(unlocks.isOpen('b', 'room', at(24, 13))).toBe(false);
    expect(unlocks.isOpen('a', 'other', at(24, 13))).toBe(false);
  });

  it('stays open after the app is closed, until nine the next morning', async () => {
    const storage = fakeStorage();
    (await start(storage)).unlock('a', 'room', LOCK, at(24, 12));
    const restarted = await start(storage);
    expect(restarted.isOpen('a', 'room', at(25, 8, 59))).toBe(true);
    expect(restarted.isOpen('a', 'room', at(25, 9))).toBe(false);
  });

  it('is not loaded, and so shut, until the storage was read', async () => {
    const unlocks = createUnlocks(fakeStorage());
    expect(unlocks.isLoaded()).toBe(false);
    await unlocks.load();
    expect(unlocks.isLoaded()).toBe(true);
  });

  it('reads a broken saved value as shut', async () => {
    const storage = fakeStorage();
    (await start(storage)).unlock('a', 'room', LOCK, at(24, 12));
    for (const key of storage.data.keys()) storage.data.set(key, '{"a:room":{"until":"no"}}');
    expect((await start(storage)).isOpen('a', 'room', at(24, 13))).toBe(false);
  });

  it('forgets one Room that was left, also on disk', async () => {
    const storage = fakeStorage();
    const unlocks = await start(storage);
    unlocks.unlock('a', 'room', LOCK, at(24, 12));
    unlocks.unlock('a', 'other', LOCK, at(24, 12));
    unlocks.forget('a', 'room');
    const restarted = await start(storage);
    expect(restarted.isOpen('a', 'room', at(24, 13))).toBe(false);
    expect(restarted.isOpen('a', 'other', at(24, 13))).toBe(true);
  });

  it('forgets everything at sign-out, even before the storage was read', async () => {
    const storage = fakeStorage();
    (await start(storage)).unlock('a', 'room', LOCK, at(24, 12));
    const unlocks = createUnlocks(storage);
    const loading = unlocks.load();
    await unlocks.clear();
    await loading;
    expect(unlocks.isOpen('a', 'room', at(24, 13))).toBe(false);
    expect(storage.data.size).toBe(0);
  });

  it.each([
    ['question', { ...LOCK, question: 'When was our first call?' }],
    ['kind of answer', { ...LOCK, hasTime: true }],
  ])('shuts when the %s changed since the answer', async (_name, now) => {
    const unlocks = await start();
    unlocks.unlock('a', 'room', LOCK, at(24, 12));
    unlocks.dropIfChanged('a', 'room', now, at(24, 13));
    expect(unlocks.isOpen('a', 'room', at(24, 13))).toBe(false);
  });

  const read = (changedAt: string) => ({ ...LOCK, changedAt });

  it('shuts when only the date changed on the other phone, also after a restart', async () => {
    const storage = fakeStorage();
    (await start(storage)).unlock('a', 'room', read('monday'), at(24, 12));
    const restarted = await start(storage);
    restarted.dropIfChanged('a', 'room', read('monday'), at(24, 13));
    expect(restarted.isOpen('a', 'room', at(24, 13))).toBe(true);
    restarted.dropIfChanged('a', 'room', read('tuesday'), at(24, 14));
    expect(restarted.isOpen('a', 'room', at(24, 14))).toBe(false);
  });

  it('takes the version of my own change from the next read', async () => {
    const storage = fakeStorage();
    (await start(storage)).unlock('a', 'room', LOCK, at(24, 12));
    (await start(storage)).dropIfChanged('a', 'room', read('tuesday'), at(24, 13));
    const restarted = await start(storage);
    expect(restarted.isOpen('a', 'room', at(24, 13))).toBe(true);
    restarted.dropIfChanged('a', 'room', read('wednesday'), at(24, 14));
    expect(restarted.isOpen('a', 'room', at(24, 14))).toBe(false);
  });

  it('ignores a lock read before the answer was given', async () => {
    const unlocks = await start();
    unlocks.unlock('a', 'room', LOCK, at(24, 12));
    unlocks.dropIfChanged('a', 'room', { ...LOCK, question: 'old' }, at(24, 11));
    unlocks.dropIfChanged('a', 'room', LOCK, at(24, 13));
    expect(unlocks.isOpen('a', 'room', at(24, 13))).toBe(true);
  });

  it('tells its listeners when it opens, shuts and runs out', async () => {
    const unlocks = await start();
    const heard = jest.fn();
    const stop = unlocks.subscribe(heard);
    unlocks.unlock('a', 'room', LOCK, at(24, 12));
    unlocks.expire(at(24, 13));
    expect(heard).toHaveBeenCalledTimes(1);
    expect(unlocks.openUntil('a', 'room')).toBe(at(25, 9));
    unlocks.expire(at(25, 9));
    expect(heard).toHaveBeenCalledTimes(2);
    expect(unlocks.openUntil('a', 'room')).toBeNull();
    stop();
  });
});
