import {
  dayBreakdown,
  isDayOpenable,
  joinNames,
  missedBy,
  otherMembers,
  restingHabits,
  sortByFinish,
  defaultGradient,
  spaceHeroPalette,
  spaceTopLines,
  stripMissedCount,
} from './space-view';
import { summarizeDay, type FinishRow } from './together';
import type { MemberStatus } from './people';
import { Colors } from '@/constants/theme';

const habit = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  title: `habit ${id}`,
  created_at: '2026-12-01T08:00:00Z',
  ...extra,
});
const members = [
  { user_id: 'me', joined_at: '2026-12-01T08:00:00Z' },
  { user_id: 'her', joined_at: '2026-12-01T08:00:00Z' },
];
const fin = (habit_id: string, user_id: string, day: string): FinishRow => ({
  habit_id,
  user_id,
  day,
  completed_at: `${day}T07:00:00Z`,
});
const DAY = '2026-12-10'; // a Thursday

describe('dayBreakdown', () => {
  const habits = [habit('a'), habit('b'), habit('c')];
  const finishes = [
    fin('a', 'me', DAY),
    fin('a', 'her', DAY),
    fin('b', 'me', DAY),
    // c: nobody
  ];

  it('lists slipped habits first, then the finished ones', () => {
    const out = dayBreakdown(DAY, habits, members, finishes);
    expect(out.items.map((i) => i.habit.id)).toEqual(['b', 'c', 'a']);
    expect(out.items.map((i) => i.together)).toEqual([false, false, true]);
  });

  it('matches the strip (summarizeDay) counts', () => {
    const out = dayBreakdown(DAY, habits, members, finishes);
    const strip = summarizeDay(DAY, habits, members, finishes);
    expect(out.counted).toBe(strip.counted);
    expect(out.done).toBe(strip.done);
    expect(out.missed).toBe(strip.counted - strip.done);
  });

  it('skips habits not scheduled that weekday and habits created that day', () => {
    const sundayOnly = habit('s', { days: 1 }); // Sunday only; DAY is Thursday
    const fresh = habit('n', { created_at: '2026-12-10T09:00:00Z' });
    const out = dayBreakdown(DAY, [sundayOnly, fresh, habit('a')], members, finishes);
    expect(out.items.map((i) => i.habit.id)).toEqual(['a']);
    const strip = summarizeDay(DAY, [sundayOnly, fresh, habit('a')], members, finishes);
    expect(out.counted).toBe(strip.counted);
  });

  it('ignores a member who joined on that day (counts from the next day)', () => {
    const late = [members[0], { user_id: 'new', joined_at: '2026-12-10T10:00:00Z' }];
    const out = dayBreakdown(DAY, [habit('a')], late, [fin('a', 'me', DAY)]);
    expect(out.items[0].members).toEqual([{ userId: 'me', finished: true }]);
    expect(out.done).toBe(1);
  });

  it('is empty when nobody counts yet', () => {
    const out = dayBreakdown(
      DAY,
      habits,
      [{ user_id: 'x', joined_at: '2026-12-10T10:00:00Z' }],
      [],
    );
    expect(out).toMatchObject({ counted: 0, done: 0, missed: 0, items: [] });
  });

  it('only looks at rows of that day', () => {
    const out = dayBreakdown(DAY, [habit('a')], members, [
      fin('a', 'me', '2026-12-09'),
      fin('a', 'her', '2026-12-09'),
    ]);
    expect(out.missed).toBe(1);
  });
});

describe('missedBy', () => {
  const item = {
    habit: habit('a'),
    members: [
      { userId: 'me', finished: false },
      { userId: 'her', finished: false },
      { userId: 'him', finished: true },
    ],
    together: false,
  };
  it('splits me from the others', () => {
    expect(missedBy(item, 'me')).toEqual({ me: true, others: ['her'] });
    expect(missedBy(item, 'her')).toEqual({ me: true, others: ['me'] });
  });
  it('says nobody slipped on a finished habit', () => {
    expect(
      missedBy({ ...item, members: [{ userId: 'me', finished: true }], together: true }, 'me'),
    ).toEqual({ me: false, others: [] });
  });
});

describe('strip helpers', () => {
  it('opens only past days that had habits', () => {
    expect(isDayOpenable({ day: '2026-12-09', counted: 2 }, '2026-12-10')).toBe(true);
    expect(isDayOpenable({ day: '2026-12-10', counted: 2 }, '2026-12-10')).toBe(false);
    expect(isDayOpenable({ day: '2026-12-08', counted: 0 }, '2026-12-10')).toBe(false);
  });
  it('counts slipped habits from the strip numbers', () => {
    expect(stripMissedCount({ counted: 4, done: 3 })).toBe(1);
    expect(stripMissedCount({ counted: 0, done: 0 })).toBe(0);
  });
});

describe('sortByFinish', () => {
  const s = (userId: string, completedAt: string | null): MemberStatus => ({
    userId,
    count: completedAt ? 1 : 0,
    finished: !!completedAt,
    completedAt,
  });
  it('puts the newest finish first and unfinished last', () => {
    const out = sortByFinish([
      s('a', null),
      s('b', '2026-12-10T07:00:00Z'),
      s('c', '2026-12-10T09:00:00Z'),
    ]);
    expect(out.map((x) => x.userId)).toEqual(['c', 'b', 'a']);
  });
});

describe('members and resting habits', () => {
  it('lists the others in order', () => {
    expect(otherMembers(members, 'me').map((m) => m.user_id)).toEqual(['her']);
    expect(otherMembers(members, undefined)).toHaveLength(2);
  });
  it('finds habits that are not due', () => {
    const all = [habit('a'), habit('b'), habit('c')];
    expect(restingHabits(all, [all[1]]).map((h) => h.id)).toEqual(['a', 'c']);
  });
});

describe('spaceHeroPalette', () => {
  const theme = Colors.light;
  it('tints an unchosen background by space type', () => {
    expect(spaceHeroPalette({ kind: 'none' }, 'couple', theme).background).toBe(theme.coupleSoft);
    expect(spaceHeroPalette({ kind: 'none' }, 'group', theme).background).toBe(theme.groupSoft);
    expect(spaceHeroPalette({ kind: 'none' }, 'personal', theme).background).toBe(theme.background);
  });
  it('keeps the readable text of a chosen color or photo', () => {
    const dark = spaceHeroPalette(
      { kind: 'color', color: '#1E2A44', text: '#FFFFFF' },
      'couple',
      theme,
    );
    expect(dark.background).toBe('#1E2A44');
    expect(dark.foreground).toBe('#FFFFFF');
    expect(
      spaceHeroPalette({ kind: 'photo', path: 'p', text: '#FFFFFF' }, 'group', theme).foreground,
    ).toBe('#FFFFFF');
  });
});

describe('joinNames', () => {
  it('uses the comma of the language', () => {
    expect(joinNames(['A', 'B'], false)).toBe('A, B');
    expect(joinNames(['أ', 'ب'], true)).toBe('أ، ب');
  });
});

describe('defaultGradient', () => {
  const theme = Colors.light;
  it('fades the type tint into the page background only when nothing is chosen', () => {
    expect(defaultGradient({ kind: 'none' }, 'couple', theme)).toEqual([
      theme.coupleSoft,
      theme.background,
    ]);
    expect(defaultGradient({ kind: 'none' }, 'group', theme)?.[0]).toBe(theme.groupSoft);
    expect(defaultGradient({ kind: 'none' }, 'personal', theme)?.[0]).toBe(theme.personalSoft);
    expect(
      defaultGradient({ kind: 'color', color: '#112233', text: '#FFFFFF' }, 'couple', theme),
    ).toBeNull();
    expect(
      defaultGradient({ kind: 'photo', path: 'p', text: '#FFFFFF' }, 'couple', theme),
    ).toBeNull();
  });
});

describe('spaceTopLines (#47)', () => {
  it('leads with the space name and keeps the couple names under it', () => {
    expect(spaceTopLines('couple', 'Our home', 'Khaled & Sara')).toEqual({
      heading: 'Our home',
      names: 'Khaled & Sara',
    });
  });

  it('shows only the space name for a group or a personal space', () => {
    expect(spaceTopLines('group', 'Family', 'ignored')).toEqual({ heading: 'Family', names: null });
    expect(spaceTopLines('personal', ' Me ', null)).toEqual({ heading: 'Me', names: null });
  });

  it('keeps the names while the space name loads', () => {
    expect(spaceTopLines('couple', null, 'Khaled & Sara')).toEqual({
      heading: null,
      names: 'Khaled & Sara',
    });
    expect(spaceTopLines('group', null, null)).toEqual({ heading: null, names: null });
  });

  it('falls back to the couple names when the space has no name, never twice', () => {
    expect(spaceTopLines('couple', '  ', 'Khaled & Sara')).toEqual({
      heading: 'Khaled & Sara',
      names: null,
    });
    expect(spaceTopLines('couple', 'Khaled & Sara', 'Khaled & Sara')).toEqual({
      heading: 'Khaled & Sara',
      names: null,
    });
    expect(spaceTopLines('couple', 'Us', null)).toEqual({ heading: 'Us', names: null });
  });
});
