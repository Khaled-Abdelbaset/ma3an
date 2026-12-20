import {
  applyDelta,
  checkinErrorMessage,
  clampCount,
  groupBySection,
  membersDone,
  removeCheckin,
  rollbackCheckin,
  toggleDelta,
  upsertCheckin,
} from './logic';
import type { CheckinRow, HabitRow, SectionRow } from './types';

const DAY = '2026-12-15';
const row = (habit_id: string, user_id: string, count: number, done = false): CheckinRow => ({
  habit_id,
  user_id,
  day: DAY,
  count,
  completed_at: done ? '2026-12-15T05:40:00Z' : null,
  updated_at: '2026-12-15T05:40:00Z',
});
const habit = (id: string, section_id: string, position: number, target = 1) =>
  ({ id, section_id, position, target }) as HabitRow;

describe('clampCount and toggleDelta', () => {
  it('keeps the count between 0 and the target', () => {
    expect(clampCount(-3, 33)).toBe(0);
    expect(clampCount(40, 33)).toBe(33);
    expect(clampCount(10, 33)).toBe(10);
  });
  it('checks an unfinished habit and unchecks a finished one', () => {
    expect(toggleDelta(0)).toBe(1);
    expect(toggleDelta(1)).toBe(-1);
  });
});

describe('applyDelta', () => {
  const now = new Date('2026-12-15T06:00:00Z');
  it('creates my row on the first tap and completes a check habit', () => {
    const next = applyDelta([], { id: 'h1', target: 1 }, 'me', DAY, 1, now);
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({ count: 1, completed_at: now.toISOString() });
  });
  it('clears completed_at when the count drops below the target', () => {
    const list = [row('h1', 'me', 1, true)];
    const next = applyDelta(list, { id: 'h1', target: 1 }, 'me', DAY, -1, now);
    expect(next[0]).toMatchObject({ count: 0, completed_at: null });
  });
  it('never goes below 0 or above the target', () => {
    expect(applyDelta([], { id: 'h1', target: 33 }, 'me', DAY, -1, now)[0].count).toBe(0);
    const full = [row('h1', 'me', 33, true)];
    expect(applyDelta(full, { id: 'h1', target: 33 }, 'me', DAY, 10, now)[0].count).toBe(33);
  });
  it('keeps the first completion time and leaves other rows alone', () => {
    const list = [row('h1', 'me', 33, true), row('h1', 'you', 5)];
    const next = applyDelta(list, { id: 'h1', target: 33 }, 'me', DAY, 1, now);
    expect(next[0].completed_at).toBe('2026-12-15T05:40:00Z');
    expect(next[1]).toBe(list[1]);
  });
});

describe('upsertCheckin and removeCheckin', () => {
  it('replaces my row or adds a new one', () => {
    const list = [row('h1', 'me', 1)];
    expect(upsertCheckin(list, row('h1', 'me', 2))[0].count).toBe(2);
    expect(upsertCheckin(list, row('h1', 'you', 1))).toHaveLength(2);
  });
  it('removes only the matching row', () => {
    const list = [row('h1', 'me', 1), row('h1', 'you', 1)];
    expect(removeCheckin(list, 'h1', 'me')).toEqual([list[1]]);
  });
});

describe('groupBySection', () => {
  const sections = [
    { id: 's2', position: 1, title: 'المساء' },
    { id: 's1', position: 0, title: 'عام' },
    { id: 's3', position: 2, title: 'فارغ' },
  ] as SectionRow[];
  it('orders sections and habits and drops empty sections', () => {
    const habits = [habit('b', 's1', 1), habit('a', 's1', 0), habit('c', 's2', 0)];
    const groups = groupBySection(sections, habits);
    expect(groups.map((g) => g.section.id)).toEqual(['s1', 's2']);
    expect(groups[0].habits.map((h) => h.id)).toEqual(['a', 'b']);
  });
});

describe('membersDone', () => {
  it('counts members who finished the habit', () => {
    const members = [{ user_id: 'me' }, { user_id: 'you' }, { user_id: 'third' }];
    const list = [row('h1', 'me', 1, true), row('h1', 'you', 0), row('h2', 'third', 1, true)];
    expect(membersDone('h1', members, list)).toEqual({ done: 1, total: 3 });
  });
});

describe('checkinErrorMessage', () => {
  it('maps known errors and falls back to a generic message', () => {
    expect(checkinErrorMessage({ message: 'not_member' })).toContain('ليست من مساحاتك');
    expect(checkinErrorMessage({ message: 'TypeError: Network request failed' })).toContain(
      'الإنترنت',
    );
    expect(checkinErrorMessage(null)).toContain('لم نستطع حفظ');
  });
});

describe('rollbackCheckin', () => {
  it('puts my row back to what it was and leaves the others alone', () => {
    const before = row('h1', 'me', 2);
    const partner = row('h1', 'partner', 1);
    const optimistic = [row('h1', 'me', 3), partner];
    expect(rollbackCheckin(optimistic, 'h1', 'me', before)).toEqual([partner, before]);
  });

  it('removes my row when there was none before the tap', () => {
    const partner = row('h1', 'partner', 1);
    expect(rollbackCheckin([row('h1', 'me', 1), partner], 'h1', 'me', undefined)).toEqual([
      partner,
    ]);
  });
});
