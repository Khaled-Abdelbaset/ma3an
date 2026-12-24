import {
  addDays,
  dateFromRow,
  dayProblem,
  daysBetween,
  homeDates,
  kindColumns,
  nextAnniversary,
  sortDates,
  toggleOffset,
  viewDate,
  type SpecialDate,
} from './logic';

const date = (over: Partial<SpecialDate>): SpecialDate => ({
  id: 'a',
  spaceId: 's',
  title: 'T',
  date: '2027-03-01',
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
    expect(home.together?.date.id).toBe('together');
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

  it('keeps a countdown ahead and days together behind', () => {
    expect(dayProblem('countdown', null, '2027-01-02')).toBe('missing');
    expect(dayProblem('countdown', '2027-01-01', '2027-01-02')).toBe('past');
    expect(dayProblem('together', '2027-01-03', '2027-01-02')).toBe('future');
    expect(dayProblem('anniversary', '1999-01-01', '2027-01-02')).toBeNull();
  });

  it('switches a reminder on and off in order', () => {
    expect(toggleOffset([0, 7], 1)).toEqual([0, 1, 7]);
    expect(toggleOffset([0, 1], 0)).toEqual([1]);
  });
});
