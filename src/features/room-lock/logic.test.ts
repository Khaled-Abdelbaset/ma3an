import {
  EMPTY_ANSWER,
  answerToDate,
  dateFields,
  timeFields,
  LOCK_AFTER_MS,
  isRoomRoute,
  isUnlockFresh,
  latinDigits,
  parseAnswer,
  parseLockState,
  parseTryResult,
  secondsLeft,
} from './logic';

const fields = (day: string, month: string, year: string, hour = '', minute = '') => ({
  ...EMPTY_ANSWER,
  day,
  month,
  year,
  hour,
  minute,
});

describe('isRoomRoute', () => {
  it.each([
    'spaces/[id]/room',
    'spaces/[id]/room/index',
    'spaces/[id]/room/chat',
    'spaces/[id]/room-settings',
    'spaces/[id]/make-sticker',
    'spaces/[id]/date-lock',
  ])('covers %s', (name) => expect(isRoomRoute(name)).toBe(true));

  it.each([
    'spaces/[id]',
    'spaces/[id]/settings',
    'spaces/[id]/invite',
    'spaces/[id]/misbaha/[habitId]',
    'spaces/join',
    'index',
  ])('leaves %s alone', (name) => expect(isRoomRoute(name)).toBe(false));
});

describe('isUnlockFresh', () => {
  const now = 1_000_000_000;
  it('asks when never unlocked', () => expect(isUnlockFresh(null, now)).toBe(false));
  it('stays open within five minutes', () =>
    expect(isUnlockFresh(now - LOCK_AFTER_MS + 1, now)).toBe(true));
  it('asks again after five minutes', () =>
    expect(isUnlockFresh(now - LOCK_AFTER_MS, now)).toBe(false));
  it('asks again when the clock was moved back', () =>
    expect(isUnlockFresh(now + 1000, now)).toBe(false));
});

describe('parseAnswer', () => {
  it('pads the date', () =>
    expect(parseAnswer(fields('5', '3', '2024'), false)).toEqual({
      date: '2024-03-05',
      time: null,
    }));
  it('reads Arabic digits', () => {
    expect(latinDigits('٠١٢٣٤٥٦٧٨٩ ۰۹')).toBe('0123456789 09');
    expect(parseAnswer(fields('٥', '٣', '٢٠٢٤', '٩', '٥'), true)).toEqual({
      date: '2024-03-05',
      time: '09:05',
    });
  });
  it.each([
    ['31', '4', '2024'],
    ['29', '2', '2023'],
    ['0', '1', '2024'],
    ['1', '13', '2024'],
    ['1', '1', '24'],
    ['', '1', '2024'],
    ['1x', '1', '2024'],
  ])('refuses %s/%s/%s', (day, month, year) =>
    expect(parseAnswer(fields(day, month, year), false)).toBeNull(),
  );
  it('needs the time only when the lock has one', () => {
    expect(parseAnswer(fields('1', '1', '2024'), true)).toBeNull();
    expect(parseAnswer(fields('1', '1', '2024', '24', '0'), true)).toBeNull();
    expect(parseAnswer(fields('1', '1', '2024', 'zz', ''), false)?.time).toBeNull();
  });
});

describe('server answers', () => {
  it('counts the wait down and stops at zero', () => {
    expect(secondsLeft(900, 0, 1000)).toBe(899);
    expect(secondsLeft(5, 0, 60_000)).toBe(0);
  });
  it('reads an unreadable state as locked', () => {
    expect(parseLockState(null).hasLock).toBe(true);
    expect(parseLockState({ has_lock: false }).hasLock).toBe(false);
  });
  it('only an explicit ok opens', () => {
    expect(parseTryResult({ ok: 'true' }).ok).toBe(false);
    expect(parseTryResult({ ok: true, tries_left: 5 })).toEqual({
      ok: true,
      triesLeft: 5,
      waitSeconds: 0,
    });
  });
});

describe('picker values', () => {
  const now = new Date(2026, 11, 24, 8, 30);

  it('opens on today at noon when nothing is chosen', () => {
    expect(answerToDate(EMPTY_ANSWER, now)).toEqual(new Date(2026, 11, 24, 12, 0));
  });

  it('keeps a picked day and time through to the server answer', () => {
    const picked = new Date(2019, 1, 28, 21, 5);
    const chosen = { ...dateFields(picked), ...timeFields(picked) };
    expect(answerToDate(chosen, now)).toEqual(picked);
    expect(parseAnswer(chosen, true)).toEqual({ date: '2019-02-28', time: '21:05' });
  });
});
