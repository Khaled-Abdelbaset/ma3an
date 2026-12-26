import { yearsAndDays, type SpecialDate } from '@/features/dates/logic';

import { daysOfUs, timeTogether, togetherName } from './days-of-us';

const together = (date: string): SpecialDate => ({
  id: date,
  spaceId: 's',
  title: 'us',
  date,
  time: null,
  kind: 'together',
  icon: 'heart',
  offsets: [],
  showOnHome: false,
});

describe('yearsAndDays', () => {
  it('counts whole years and the days since the last anniversary', () => {
    expect(yearsAndDays('2024-03-10', '2026-03-12')).toEqual({ years: 2, days: 2 });
    expect(yearsAndDays('2024-03-10', '2026-03-09')).toEqual({ years: 1, days: 364 });
    expect(yearsAndDays('2026-03-10', '2026-03-10')).toEqual({ years: 0, days: 0 });
  });

  it('keeps 29 February on 28 February in other years', () => {
    expect(yearsAndDays('2024-02-29', '2025-02-28')).toEqual({ years: 1, days: 0 });
  });

  it('never counts backwards', () => {
    expect(yearsAndDays('2027-01-01', '2026-01-01')).toEqual({ years: 0, days: 0 });
  });
});

describe('timeTogether', () => {
  it('splits the time since the earliest date into years and days', () => {
    const dates = [together('2025-01-01'), together('2024-01-01')];
    expect(timeTogether(dates, '2026-01-10')).toEqual({ years: 2, days: 9 });
  });

  it('is null without a "days together" date', () => {
    expect(timeTogether([], '2026-01-01')).toBeNull();
  });
});

describe('togetherName', () => {
  it('is the name of the date the days count from', () => {
    const later = { ...together('2025-01-01'), title: 'Our wedding' };
    const first = { ...together('2024-01-01'), title: 'The day we met' };
    expect(togetherName([later, first])).toBe('The day we met');
  });

  it('is null without a date or a name', () => {
    expect(togetherName([])).toBeNull();
    expect(togetherName([{ ...together('2024-01-01'), title: '  ' }])).toBeNull();
  });
});

describe('daysOfUs', () => {
  it('is null without a "days together" date', () => {
    expect(daysOfUs([], '2026-01-01')).toBeNull();
  });

  it('counts from the earliest one', () => {
    const text = daysOfUs([together('2025-01-01'), together('2024-01-01')], '2026-01-01');
    expect(text).toBe(daysOfUs([together('2024-01-01')], '2026-01-01'));
    expect(text).not.toBe(daysOfUs([together('2025-01-01')], '2026-01-01'));
  });
});
