import { setActiveLanguage } from '@/i18n';

import { buildSitReminders } from './reminders';
import type { SitCycle } from './types';

const cycle = (over: Partial<SitCycle> = {}): SitCycle => ({
  id: 'c',
  dueDay: '2027-03-18',
  plannedDay: '2027-03-18',
  movedBy: null,
  startedAt: null,
  startedBy: null,
  endedAt: null,
  turn: null,
  cardId: null,
  doneUsers: [],
  rev: 0,
  createdAt: '2027-02-18T20:00:00Z',
  ...over,
});

const promise = {
  id: 'p',
  cycleId: 'old',
  itemId: null,
  ownerId: null as string | null,
  text: 'something private',
  doneAt: null,
  createdAt: '2027-02-18T20:00:00Z',
};

const base = {
  spaceId: 's',
  userId: 'me',
  title: 'قعدتنا',
  cycle: cycle(),
  previous: cycle({ id: 'old', endedAt: '2027-02-18T18:00:00Z' }),
  promises: [] as (typeof promise)[],
  now: new Date(2027, 1, 19, 12),
};

beforeAll(() => setActiveLanguage('ar'));

describe('sit-down reminders', () => {
  it('asks three days before, and again on the day', () => {
    const plan = buildSitReminders(base);
    expect(plan.map((r) => r.identifier)).toEqual([
      'sit:c:2027-03-18:confirm',
      'sit:c:2027-03-18:day',
    ]);
    expect(plan[0].trigger.at).toEqual(new Date(2027, 2, 15, 9));
  });

  it('skips what has passed and a sit-down already started', () => {
    expect(buildSitReminders({ ...base, now: new Date(2027, 2, 16) })).toHaveLength(1);
    expect(
      buildSitReminders({ ...base, cycle: cycle({ startedAt: '2027-03-18T19:00:00Z' }) }),
    ).toEqual([]);
  });

  it('reminds during the month of an open promise of mine, without its words', () => {
    const plan = buildSitReminders({ ...base, cycle: null, promises: [promise] });
    expect(plan.map((r) => r.trigger.at.getDate())).toEqual([25, 4, 11]);
    expect(JSON.stringify(plan)).not.toContain('something private');
  });

  it('is silent about a promise that is done or only the other’s', () => {
    for (const change of [{ doneAt: 'x' }, { ownerId: 'you' }]) {
      expect(
        buildSitReminders({ ...base, cycle: null, promises: [{ ...promise, ...change }] }),
      ).toEqual([]);
    }
  });
});
