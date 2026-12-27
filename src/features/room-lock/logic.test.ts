import {
  EMPTY_ANSWER,
  dateFields,
  pickerValue,
  timeFields,
  isRoomRoute,
  isSoftRoute,
  latinDigits,
  lockSteps,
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
    'spaces/[id]/room-sound',
    'spaces/[id]/room-memories',
    'spaces/[id]/make-sticker',
    'spaces/[id]/date-lock',
    'spaces/[id]/room-memories-add',
    'spaces/[id]/room-memory',
    'spaces/[id]/room-timeline',
    'spaces/[id]/room-sitdown',
    'spaces/[id]/room-sitdown-add',
    'spaces/[id]/room-sitdown-live',
    'spaces/[id]/room-sitdown-walk',
    'spaces/[id]/room-sitdown-year',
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
  it('reads when the lock last changed, if the database says', () => {
    expect(parseLockState({ changed_at: '2026-12-24T10:00:00+00:00' }).changedAt).toBe(
      '2026-12-24T10:00:00+00:00',
    );
    expect(parseLockState({ has_lock: true }).changedAt).toBeNull();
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
  it('has nothing to open on until something is chosen', () => {
    expect(pickerValue(EMPTY_ANSWER)).toEqual({ date: null, time: null });
  });

  it('keeps a picked day and time through to the server answer', () => {
    const chosen = { ...dateFields('2019-02-08'), ...timeFields('09:05') };
    expect(pickerValue(chosen)).toEqual({ date: '2019-02-08', time: '09:05' });
    expect(parseAnswer(chosen, true)).toEqual({ date: '2019-02-08', time: '09:05' });
  });
});

describe('lockSteps', () => {
  it.each([
    ['question', true, ['current', 'question', 'date']],
    ['answer', true, ['current', 'date']],
    ['reset', true, ['question', 'date']],
    ['question', false, ['question', 'date']],
  ] as const)('%s, with a lock: %s', (edit, hasLock, steps) =>
    expect(lockSteps(edit, hasLock)).toEqual(steps),
  );
});

describe('isSoftRoute', () => {
  it('softens the Room screens, but not the secret ones or Tasks', () => {
    expect(isSoftRoute('spaces/[id]/room-chat')).toBe(true);
    expect(isSoftRoute('spaces/[id]/room')).toBe(true);
    expect(isSoftRoute('spaces/[id]/room-secret')).toBe(false);
    expect(isSoftRoute('spaces/[id]/room-secrets')).toBe(false);
    expect(isSoftRoute('spaces/[id]/settings')).toBe(false);
  });
});
