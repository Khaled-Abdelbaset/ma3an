import {
  describeRepeat,
  draftFromRow,
  firstSend,
  EMPTY_DRAFT,
  quickChoices,
  scheduleError,
  stepError,
  toggleDay,
  toInstant,
  type Draft,
  arrivalStatus,
  seenUpTo,
  pickArrival,
} from './logic';

const noon = new Date(2026, 11, 24, 12, 0);
const draft = (changes: Partial<Draft>): Draft => ({
  ...EMPTY_DRAFT,
  body: 'hi',
  date: '2026-12-24',
  time: '13:00',
  ...changes,
});

describe('scheduled message logic', () => {
  it('offers tonight and tomorrow morning, and drops tonight once it has passed', () => {
    expect(quickChoices(noon)).toEqual([
      { id: 'tonight', date: '2026-12-24', time: '22:00' },
      { id: 'morning', date: '2026-12-25', time: '10:00' },
    ]);
    expect(quickChoices(new Date(2026, 11, 31, 23, 0))).toEqual([
      { id: 'morning', date: '2027-01-01', time: '10:00' },
    ]);
  });

  it('needs words and a moment', () => {
    expect(stepError('write', draft({ body: '  ' }), noon)).toBe('later.err.empty');
    expect(stepError('when', draft({ time: null }), noon)).toBe('later.err.pickTime');
    expect(stepError('when', draft({}), noon)).toBeNull();
  });

  it('refuses a passed one-time message but lets a repeat start later', () => {
    expect(stepError('review', draft({ time: '11:00' }), noon)).toBe('later.err.past');
    expect(stepError('review', draft({ time: '11:00', repeat: 'daily' }), noon)).toBeNull();
  });

  it('needs days for a weekly repeat and an end after the start', () => {
    expect(stepError('repeat', draft({ repeat: 'weekly' }), noon)).toBe('later.err.pickDays');
    expect(stepError('repeat', draft({ repeat: 'daily', until: '2026-12-01' }), noon)).toBe(
      'later.err.until',
    );
  });

  it('finds the first send of a repeat', () => {
    // 2026-12-24 is a Thursday: the next Friday is the 25th.
    expect(firstSend(draft({ repeat: 'weekly', weekdays: [5] }), noon)).toEqual(
      new Date(2026, 11, 25, 13, 0),
    );
    expect(firstSend(draft({ repeat: 'daily', time: '11:00' }), noon)).toEqual(
      new Date(2026, 11, 25, 11, 0),
    );
    expect(
      firstSend(draft({ repeat: 'daily', time: '11:00', until: '2026-12-24' }), noon),
    ).toBeNull();
  });

  it('keeps chosen weekdays in order', () => {
    expect(toggleDay([5], 1)).toEqual([1, 5]);
    expect(toggleDay([1, 5], 5)).toEqual([1]);
  });

  it('reads a row back, moving an old repeat start to today', () => {
    const row = {
      body: 'x',
      repeat: 'daily',
      weekdays: [],
      start_date: '2026-12-01',
      send_time: '07:30:00',
      until_date: null,
    };
    expect(draftFromRow(row, noon)).toMatchObject({ date: '2026-12-24', time: '07:30' });
    expect(draftFromRow({ ...row, repeat: 'none' }, noon).date).toBe('2026-12-01');
  });

  it('describes the repeat and turns codes into sentences', () => {
    expect(describeRepeat('none', [], null)).not.toBe(describeRepeat('daily', [], null));
    expect(describeRepeat('weekly', [0, 1, 2, 3, 4, 5, 6], null)).toBe(
      describeRepeat('daily', [], null),
    );
    expect(scheduleError('scheduled_limit')).not.toBe(scheduleError('anything'));
  });

  it('builds the local instant', () => {
    expect(toInstant('2026-12-24', '22:05')).toEqual(new Date(2026, 11, 24, 22, 5));
  });
});

describe('arrived messages', () => {
  it('says seen only when the receiver shared it', () => {
    expect(arrivalStatus({ received_at: null, seen_at: null })).toBe('sent');
    expect(arrivalStatus({ received_at: 'x', seen_at: null })).toBe('delivered');
    expect(arrivalStatus({ received_at: 'x', seen_at: 'y' })).toBe('seen');
  });

  it('marks up to the newest one sent to me, never by my own', () => {
    const list = [
      { sender_id: 'me', delivered_at: '3' },
      { sender_id: 'them', delivered_at: '2' },
      { sender_id: 'them', delivered_at: '1' },
    ];
    expect(seenUpTo(list, 'me')).toBe('2');
    expect(seenUpTo(list.slice(0, 1), 'me')).toBeNull();
  });
});

describe('which arrival pops up', () => {
  const list = [
    { id: 'mine', sender_id: 'me' },
    { id: 'newer', sender_id: 'them' },
    { id: 'older', sender_id: 'them' },
  ];

  it('takes the one the push names, also an older one', () => {
    expect(pickArrival(list, 'me', 'older')?.id).toBe('older');
  });

  it("takes the partner's newest when nothing is named", () => {
    expect(pickArrival(list, 'me', 'new')?.id).toBe('newer');
  });

  it('shows nothing for my own, a missing one or an empty list', () => {
    expect(pickArrival(list, 'me', 'mine')).toBeNull();
    expect(pickArrival(list, 'me', 'gone')).toBeNull();
    expect(pickArrival([], 'me', 'new')).toBeNull();
  });
});
