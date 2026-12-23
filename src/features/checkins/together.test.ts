import {
  addDays,
  computeStreak,
  habitDoneTogether,
  habitTogetherState,
  lastDays,
  memberCountsOn,
  summarizeDay,
  type DaySummary,
  type FinishRow,
} from './together';

const old = '2026-01-01T10:00:00';
const habit = { id: 'h', created_at: old };
const done = (user: string, day: string): FinishRow => ({
  habit_id: 'h',
  user_id: user,
  day,
  completed_at: `${day}T08:00:00`,
});

describe('day helpers', () => {
  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('lists the last days oldest first', () => {
    expect(lastDays('2026-12-15', 3)).toEqual(['2026-12-13', '2026-12-14', '2026-12-15']);
  });
});

describe('memberCountsOn', () => {
  it('counts a member from the day after they joined', () => {
    const joined = '2026-12-15T09:00:00';
    expect(memberCountsOn(joined, '2026-12-15')).toBe(false);
    expect(memberCountsOn(joined, '2026-12-16')).toBe(true);
  });
});

describe('habitDoneTogether', () => {
  const members = [
    { user_id: 'a', joined_at: old },
    { user_id: 'b', joined_at: old },
  ];
  const day = '2026-12-15';
  it('is false until every member finished', () => {
    expect(habitDoneTogether(habit, day, members, [done('a', day)])).toBe(false);
  });
  it('is true when every member finished', () => {
    expect(habitDoneTogether(habit, day, members, [done('a', day), done('b', day)])).toBe(true);
  });
  it('ignores unfinished rows and other days', () => {
    const rows: FinishRow[] = [
      done('a', day),
      { ...done('b', day), completed_at: null },
      done('b', '2026-12-14'),
    ];
    expect(habitDoneTogether(habit, day, members, rows)).toBe(false);
  });
  it('counts a habit from the day it is added, not before', () => {
    const fresh = { id: 'h', created_at: '2026-12-15T08:00:00' };
    expect(habitDoneTogether(fresh, '2026-12-14', members, [])).toBeNull();
    expect(habitDoneTogether(fresh, day, members, [])).toBe(false);
  });
  it('does not wait for a member who joined today', () => {
    const withNew = [...members, { user_id: 'c', joined_at: '2026-12-15T07:00:00' }];
    expect(habitDoneTogether(habit, day, withNew, [done('a', day), done('b', day)])).toBe(true);
    expect(
      habitDoneTogether(habit, '2026-12-16', withNew, [
        done('a', '2026-12-16'),
        done('b', '2026-12-16'),
      ]),
    ).toBe(false);
  });
  it('is null when nobody counts yet (personal space joined today)', () => {
    const solo = [{ user_id: 'a', joined_at: '2026-12-15T07:00:00' }];
    expect(habitDoneTogether(habit, day, solo, [done('a', day)])).toBeNull();
  });
  it('works for a personal space', () => {
    expect(habitDoneTogether(habit, day, [members[0]], [done('a', day)])).toBe(true);
  });
});

describe('habitTogetherState', () => {
  const members = [
    { user_id: 'a', joined_at: old },
    { user_id: 'b', joined_at: '2026-12-15T07:00:00' },
  ];
  const day = '2026-12-15';
  const next = '2026-12-16';
  it('is waiting when the counted members finished but a member joined today', () => {
    expect(habitTogetherState(habit, day, members, [done('a', day)])).toBe('waiting');
  });
  it('is together once nobody is waiting to start counting', () => {
    const rows = [done('a', next), done('b', next)];
    expect(habitTogetherState(habit, next, members, rows)).toBe('together');
  });
  it('is null while a counted member has not finished', () => {
    expect(habitTogetherState(habit, day, members, [])).toBeNull();
  });
  it('is together for a personal space', () => {
    expect(habitTogetherState(habit, day, [members[0]], [done('a', day)])).toBe('together');
  });
  it('is null when nobody counts yet', () => {
    expect(habitTogetherState(habit, day, [members[1]], [done('b', day)])).toBeNull();
  });
});

describe('summarizeDay', () => {
  it('counts habits and the ones done together', () => {
    const members = [{ user_id: 'a', joined_at: old }];
    const habits = [
      habit,
      { id: 'h2', created_at: old },
      { id: 'later', created_at: '2026-12-16T01:00:00' },
    ];
    expect(summarizeDay('2026-12-15', habits, members, [done('a', '2026-12-15')])).toEqual({
      day: '2026-12-15',
      counted: 2,
      done: 1,
    });
  });
});

describe('computeStreak', () => {
  const s = (counted: number, doneN: number): DaySummary => ({ day: 'x', counted, done: doneN });
  it('is zero with no days', () => expect(computeStreak([])).toEqual({ streak: 0, capped: false }));
  it('counts consecutive finished days including today', () => {
    expect(computeStreak([s(2, 1), s(2, 2), s(2, 2), s(2, 2)]).streak).toBe(3);
  });
  it('does not break on an unfinished today', () => {
    expect(computeStreak([s(2, 0), s(2, 2), s(2, 2), s(2, 1)]).streak).toBe(2);
  });
  it('breaks on an unfinished earlier day', () => {
    const result = computeStreak([s(1, 1), s(1, 0), s(1, 1), s(1, 1), s(1, 0)]);
    expect(result).toEqual({ streak: 2, capped: false });
  });
  it('skips days with nothing counted', () => {
    expect(computeStreak([s(1, 1), s(0, 0), s(1, 1), s(1, 1)]).streak).toBe(3);
  });
  it('reports capped when the whole window is finished', () => {
    expect(computeStreak([s(1, 1), s(1, 1)])).toEqual({ streak: 2, capped: true });
  });
  it('is zero when yesterday was missed and today is unfinished', () => {
    expect(computeStreak([s(1, 1), s(1, 0), s(1, 0)]).streak).toBe(0);
  });
});

describe('repeat days (P4)', () => {
  // 2026-12-18 is a Friday; 2026-12-17 a Thursday. A Friday-only habit.
  const friday = { id: 'h', created_at: old, days: 1 << 5, days_from: null };
  const members = [{ user_id: 'a', joined_at: old }];

  it('does not count on a weekday it is not scheduled', () => {
    expect(habitDoneTogether(friday, '2026-12-17', members, [])).toBeNull();
    expect(habitDoneTogether(friday, '2026-12-18', members, [])).toBe(false);
    expect(habitDoneTogether(friday, '2026-12-18', members, [done('a', '2026-12-18')])).toBe(true);
  });

  it('leaves unscheduled days out of the day summary', () => {
    expect(summarizeDay('2026-12-17', [friday], members, [])).toEqual({
      day: '2026-12-17',
      counted: 0,
      done: 0,
    });
  });

  it('does not break the streak on an unscheduled day', () => {
    const days = lastDays('2026-12-18', 8);
    const finishes = [done('a', '2026-12-11'), done('a', '2026-12-18')];
    const summaries = days.map((d) => summarizeDay(d, [friday], members, finishes));
    expect(computeStreak(summaries).streak).toBe(2);
  });

  it('stops the streak at a scheduled day that was missed', () => {
    const days = lastDays('2026-12-18', 8);
    const summaries = days.map((d) =>
      summarizeDay(d, [friday], members, [done('a', '2026-12-18')]),
    );
    expect(computeStreak(summaries).streak).toBe(1);
  });

  it('shows no "together" state on an unscheduled day', () => {
    expect(habitTogetherState(friday, '2026-12-17', members, [done('a', '2026-12-17')])).toBeNull();
  });
});
