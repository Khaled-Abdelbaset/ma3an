import {
  dayState,
  heroPalette,
  justCompleted,
  sectionProgress,
  togetherRatio,
  weekdayOf,
} from './today-view';

const done = (habit_id: string, user_id: string) => ({
  habit_id,
  user_id,
  completed_at: '2026-12-15T05:40:00Z',
});
const partial = (habit_id: string, user_id: string) => ({ habit_id, user_id, completed_at: null });

describe('sectionProgress', () => {
  const habits = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  it('counts only my finished habits of this section', () => {
    const rows = [done('a', 'me'), done('b', 'other'), partial('c', 'me')];
    expect(sectionProgress(habits, rows, 'me')).toEqual({ done: 1, total: 3 });
  });
  it('ignores finished habits of other sections', () => {
    expect(sectionProgress(habits, [done('zzz', 'me')], 'me')).toEqual({ done: 0, total: 3 });
  });
  it('is 0 of N without a signed-in user', () => {
    expect(sectionProgress(habits, [done('a', 'me')], undefined)).toEqual({ done: 0, total: 3 });
  });
});

describe('togetherRatio', () => {
  it('is a 0..1 ratio and never NaN', () => {
    expect(togetherRatio(0, 0)).toBe(0);
    expect(togetherRatio(1, 4)).toBe(0.25);
    expect(togetherRatio(5, 4)).toBe(1);
  });
});

describe('weekdayOf', () => {
  it('uses the local calendar day with Sunday as 0', () => {
    expect(weekdayOf('2026-12-13')).toBe(0);
    expect(weekdayOf('2026-12-15')).toBe(2);
    expect(weekdayOf('2026-12-19')).toBe(6);
  });
});

describe('dayState', () => {
  it('maps a strip day to done, missed or none', () => {
    expect(dayState({ allDone: true, counted: 3 })).toBe('done');
    expect(dayState({ allDone: false, counted: 3 })).toBe('missed');
    expect(dayState({ allDone: false, counted: 0 })).toBe('none');
  });
});

describe('justCompleted', () => {
  it('fires only on the move from not-all-done to all-done', () => {
    expect(justCompleted({ done: 2, counted: 3 }, { done: 3, counted: 3 })).toBe(true);
    expect(justCompleted({ done: 3, counted: 3 }, { done: 3, counted: 3 })).toBe(false);
    expect(justCompleted({ done: 3, counted: 3 }, { done: 2, counted: 3 })).toBe(false);
  });
  it('does not fire on first load or when nothing counts', () => {
    expect(justCompleted(null, { done: 3, counted: 3 })).toBe(false);
    expect(justCompleted({ done: 0, counted: 0 }, { done: 0, counted: 0 })).toBe(false);
  });
  it('fires when the first habit of the day is added and done at once', () => {
    expect(justCompleted({ done: 0, counted: 0 }, { done: 1, counted: 1 })).toBe(true);
  });
});

describe('heroPalette', () => {
  const theme = { primary: '#0F6B5C', onPrimary: '#FFFFFF' };
  it('uses the brand colors with no background', () => {
    const p = heroPalette({ kind: 'none' }, theme);
    expect(p.background).toBe('#0F6B5C');
    expect(p.foreground).toBe('#FFFFFF');
  });
  it('uses the chosen color and its readable text color', () => {
    const p = heroPalette({ kind: 'color', color: '#F6E8C8', text: '#000000' }, theme);
    expect(p.background).toBe('#F6E8C8');
    expect(p.foreground).toBe('#000000');
    expect(p.overlay).toContain('0,0,0');
  });
  it('uses white text over a photo', () => {
    const p = heroPalette({ kind: 'photo', path: 'x/1.jpg', text: '#FFFFFF' }, theme);
    expect(p.foreground).toBe('#FFFFFF');
  });
});
