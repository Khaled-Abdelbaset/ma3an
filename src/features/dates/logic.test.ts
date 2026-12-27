import {
  addDays,
  dateFromRow,
  daysBetween,
  homeDates,
  kindColumns,
  kindFor,
  listDates,
  nextAnniversary,
  sortDates,
  startsIn,
  toggleOffset,
  viewDate,
  type SpecialDate,
} from './logic';

const date = (over: Partial<SpecialDate>): SpecialDate => ({
  id: 'a',
  spaceId: 's',
  title: 'T',
  date: '2027-03-01',
  time: null,
  kind: 'countdown',
  icon: 'heart',
  offsets: [0, 1],
  showOnHome: false,
  ...over,
});

describe('calendar days', () => {
  it('counts across months, years and DST nights', () => {
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2027-04-01', '2027-05-01')).toBe(30);
    expect(daysBetween('2027-01-02', '2027-01-01')).toBe(-1);
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('keeps a 29 February anniversary on 28 February in other years', () => {
    expect(nextAnniversary('2024-02-29', '2027-01-01')).toBe('2027-02-28');
    expect(nextAnniversary('2024-02-29', '2028-01-01')).toBe('2028-02-29');
  });

  it('moves a passed anniversary to next year and keeps a future first one', () => {
    expect(nextAnniversary('2020-03-05', '2027-03-05')).toBe('2027-03-05');
    expect(nextAnniversary('2020-03-05', '2027-03-06')).toBe('2028-03-05');
    expect(nextAnniversary('2029-03-05', '2027-03-06')).toBe('2029-03-05');
  });
});

describe('viewDate', () => {
  it('counts down, marks the day and then says passed', () => {
    expect(viewDate(date({}), '2027-02-27').daysToNext).toBe(2);
    expect(viewDate(date({}), '2027-03-01').isToday).toBe(true);
    const after = viewDate(date({}), '2027-03-02');
    expect([after.passed, after.daysToNext, after.isToday]).toEqual([true, null, false]);
  });

  it('numbers an anniversary by the year', () => {
    const view = viewDate(date({ kind: 'anniversary', date: '2024-06-01' }), '2027-06-01');
    expect([view.years, view.isToday, view.daysToNext]).toEqual([3, true, 0]);
  });

  it('counts days together and stops on the milestones', () => {
    const together = date({ kind: 'together', date: '2027-01-01' });
    expect(viewDate(together, '2027-01-01').elapsed).toBe(0);
    const hundred = viewDate(together, '2027-04-11');
    expect([hundred.elapsed, hundred.milestone, hundred.isToday]).toEqual([100, 100, true]);
    const after = viewDate(together, '2027-04-12');
    expect([after.milestone, after.nextMilestone, after.daysToNext]).toEqual([null, 365, 264]);
    expect(viewDate(together, '2031-01-01').nextMilestone).toBeNull();
  });
});

describe('lists', () => {
  const dates = [
    date({ id: 'passed', date: '2027-01-01' }),
    date({ id: 'later', date: '2027-09-01' }),
    date({ id: 'soon', date: '2027-06-05', showOnHome: true }),
    date({ id: 'together', kind: 'together', date: '2027-02-01', showOnHome: true }),
    date({ id: 'today', kind: 'anniversary', date: '2020-06-01' }),
  ];

  it("puts today's first, then days together, then by closeness, passed last", () => {
    expect(sortDates(dates, '2027-06-01').map((v) => v.date.id)).toEqual([
      'today',
      'together',
      'soon',
      'later',
      'passed',
    ]);
  });

  it('shows on home only what was chosen for it', () => {
    const home = homeDates(dates, '2027-06-01');
    expect(home.today).toEqual([]);
    expect(home.together?.id).toBe('together');
    expect(home.next?.date.id).toBe('soon');
  });
});

describe('rows and input', () => {
  it('stores each kind as repeat and direction, and reads it back', () => {
    for (const kind of ['countdown', 'anniversary', 'together'] as const) {
      const read = dateFromRow({
        id: 'a',
        space_id: 's',
        title: 'T',
        date: '2027-01-01',
        ...kindColumns(kind),
        icon: 'ring',
        reminder_offsets: [0],
        show_on_home: true,
      });
      expect([read.kind, read.icon, read.showOnHome]).toEqual([kind, 'ring', true]);
    }
  });

  it('switches a reminder on and off in order', () => {
    expect(toggleOffset([0, 7], 1)).toEqual([0, 1, 7]);
    expect(toggleOffset([0, 1], 0)).toEqual([1]);
  });
});

describe('kindFor (V10-19)', () => {
  const today = '2027-03-01';

  it('lets the day decide for a new date, with one yearly switch', () => {
    expect(kindFor('2027-04-19', false, today)).toBe('countdown');
    expect(kindFor(today, false, today)).toBe('countdown');
    expect(kindFor('2027-02-28', false, today)).toBe('together');
    expect(kindFor('2027-04-19', true, today)).toBe('anniversary');
    expect(kindFor('2020-06-01', true, today)).toBe('anniversary');
  });

  it('keeps the kind of a saved date that was only renamed', () => {
    const passed = { date: '2027-01-01', kind: 'countdown' as const };
    expect(kindFor(passed.date, false, today, passed)).toBe('countdown');
    const startedToday = { date: today, kind: 'together' as const };
    expect(kindFor(today, false, today, startedToday)).toBe('together');
    const ahead = { date: '2027-05-01', kind: 'anniversary' as const };
    expect(kindFor(ahead.date, true, today, ahead)).toBe('anniversary');
  });

  it('follows the new day, or the switch, when a saved date is changed', () => {
    const trip = { date: '2027-04-01', kind: 'countdown' as const };
    expect(kindFor('2027-05-01', false, today, trip)).toBe('countdown');
    expect(kindFor('2027-02-01', false, today, trip)).toBe('together');
    expect(kindFor(trip.date, true, today, trip)).toBe('anniversary');
    const us = { date: '2025-01-01', kind: 'together' as const };
    expect(kindFor(today, false, today, us)).toBe('together');
    expect(kindFor('2027-04-01', false, today, us)).toBe('countdown');
    const birthday = { date: '2000-04-01', kind: 'anniversary' as const };
    expect(kindFor(birthday.date, false, today, birthday)).toBe('together');
  });
});

describe('the "Our dates" list (V6-11)', () => {
  const today = '2027-03-01';

  it('keeps today apart, then goes by day and time, and leaves passed ones last', () => {
    const list = listDates(
      [
        date({ id: 'later', date: '2027-04-01' }),
        date({ id: 'evening', date: '2027-03-05', time: '20:00' }),
        date({ id: 'allDay', date: '2027-03-05' }),
        date({ id: 'passed', date: '2027-02-01' }),
        date({ id: 'today', date: today }),
        // Its 100th day is 2027-03-11: between the others, not on top.
        date({ id: 'us', kind: 'together', date: '2026-12-01' }),
      ],
      today,
    );
    expect(list.today.map((v) => v.date.id)).toEqual(['today']);
    expect(list.coming.map((v) => v.date.id)).toEqual(['allDay', 'evening', 'us', 'later']);
    expect(list.rest.map((v) => v.date.id)).toEqual(['passed']);
  });

  it('says how far off a time later today is', () => {
    const at = (hour: number, minute: number) => new Date(2027, 2, 1, hour, minute);
    expect(startsIn('19:00', at(15, 0))).toEqual({ unit: 'hours', count: 4 });
    expect(startsIn('19:00', at(15, 1))).toEqual({ unit: 'hours', count: 3 });
    expect(startsIn('19:00', at(18, 15))).toEqual({ unit: 'minutes', count: 45 });
    expect(startsIn('19:00', at(19, 0))).toEqual({ unit: 'now' });
    expect(startsIn('19:00', at(23, 0))).toEqual({ unit: 'now' });
  });

  it('reads the stored time, and none from a row without one', () => {
    const row = {
      id: 'a',
      space_id: 's',
      title: 'T',
      date: today,
      repeat: 'none',
      direction: 'until',
      icon: 'heart',
      reminder_offsets: [],
      show_on_home: false,
    };
    expect(dateFromRow({ ...row, at_time: '19:30:00' }).time).toBe('19:30');
    expect(dateFromRow({ ...row, at_time: null }).time).toBeNull();
    expect(dateFromRow(row).time).toBeNull();
  });
});
