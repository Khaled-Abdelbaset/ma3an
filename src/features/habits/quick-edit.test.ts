import { applyQuickEdit, quickEditDraft, type QuickHabit } from './quick-edit';

const TODAY = '2026-12-23';
const habit: QuickHabit = {
  title: 'Morning adhkar',
  kind: 'counter',
  target: 33,
  remind_at: '09:00:00',
  section_id: 's1',
  days: 127,
  days_from: null,
};
const base = { title: 'Morning adhkar', kind: 'counter', targetText: '33', remindAt: '09:00:00' };

describe('quickEditDraft (#43)', () => {
  it('moves to another section and keeps every other value', () => {
    expect(quickEditDraft(habit, { field: 'section', sectionId: 's2' }, TODAY)).toEqual({
      draft: base,
      moveToSectionId: 's2',
    });
  });

  it('changes or clears the reminder only', () => {
    expect(quickEditDraft(habit, { field: 'reminder', remindAt: '21:30:00' }, TODAY)).toEqual({
      draft: { ...base, remindAt: '21:30:00' },
    });
    expect(quickEditDraft(habit, { field: 'reminder', remindAt: null }, TODAY)).toEqual({
      draft: { ...base, remindAt: null },
    });
  });

  it('starts a new repeat schedule tomorrow (MA3-40 rule)', () => {
    expect(quickEditDraft(habit, { field: 'days', days: 0b0100010 }, TODAY)).toEqual({
      draft: { ...base, schedule: { days: 0b0100010, days_from: '2026-12-24' } },
    });
  });

  it('changes a counter goal, never a check habit', () => {
    expect(quickEditDraft(habit, { field: 'goal', target: 100 }, TODAY)).toEqual({
      draft: { ...base, targetText: '100' },
    });
    const check = { ...habit, kind: 'check', target: 1 };
    expect(quickEditDraft(check, { field: 'goal', target: 100 }, TODAY)).toBeNull();
  });

  it('sends nothing when nothing changes', () => {
    expect(quickEditDraft(habit, { field: 'section', sectionId: 's1' }, TODAY)).toBeNull();
    expect(quickEditDraft(habit, { field: 'reminder', remindAt: '09:00' }, TODAY)).toBeNull();
    expect(quickEditDraft(habit, { field: 'days', days: 127 }, TODAY)).toBeNull();
    expect(quickEditDraft(habit, { field: 'goal', target: 33 }, TODAY)).toBeNull();
    const none = { ...habit, remind_at: null };
    expect(quickEditDraft(none, { field: 'reminder', remindAt: null }, TODAY)).toBeNull();
  });

  it('treats a missing mask as every day', () => {
    const old = { ...habit, days: null };
    expect(quickEditDraft(old, { field: 'days', days: 127 }, TODAY)).toBeNull();
  });
});

describe('applyQuickEdit (#43)', () => {
  it('shows the change at once', () => {
    expect(applyQuickEdit(habit, { field: 'section', sectionId: 's2' }, TODAY).section_id).toBe(
      's2',
    );
    expect(
      applyQuickEdit(habit, { field: 'reminder', remindAt: null }, TODAY).remind_at,
    ).toBeNull();
    expect(applyQuickEdit(habit, { field: 'goal', target: 50 }, TODAY).target).toBe(50);
    expect(applyQuickEdit(habit, { field: 'days', days: 2 }, TODAY)).toMatchObject({
      days: 2,
      days_from: '2026-12-24',
    });
  });

  it('leaves the habit as it is when the change does not apply', () => {
    expect(applyQuickEdit(habit, { field: 'days', days: 127 }, TODAY)).toBe(habit);
    const check = { ...habit, kind: 'check', target: 1 };
    expect(applyQuickEdit(check, { field: 'goal', target: 50 }, TODAY)).toBe(check);
  });
});
