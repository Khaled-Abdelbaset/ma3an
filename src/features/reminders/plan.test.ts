import { setActiveLanguage } from '@/i18n';

import { buildReminderPlan, OFFSET_DAYS, reminderText, type ReminderHabit } from './plan';

const habit = (over: Partial<ReminderHabit> = {}): ReminderHabit => ({
  id: 'h1',
  spaceId: 's1',
  title: 'أذكار الصباح',
  remindAt: '09:00:00',
  ...over,
});

const base = {
  spaceTitles: { s1: 'البيت' },
  finishedToday: new Set<string>(),
  now: new Date(2026, 11, 15, 8, 0),
};

describe('reminderText', () => {
  afterEach(() => setActiveLanguage('ar'));

  it('uses the habit and space titles in Arabic', () => {
    setActiveLanguage('ar');
    expect(reminderText('الاستغفار', 'البيت')).toEqual({
      title: 'الاستغفار',
      body: 'حان وقت عادتك في «البيت»',
    });
  });
  it('follows the app language', () => {
    setActiveLanguage('en');
    expect(reminderText('Istighfar', 'Home').body).toBe('Time for your habit in "Home"');
  });
});

describe('buildReminderPlan', () => {
  it('plans one repeating reminder per habit with a time', () => {
    const plan = buildReminderPlan({
      ...base,
      habits: [habit(), habit({ id: 'h2', remindAt: null })],
    });
    expect(plan).toHaveLength(1);
    expect(plan[0]).toMatchObject({
      identifier: 'habit:h1',
      habitId: 'h1',
      spaceId: 's1',
      trigger: { type: 'daily', hour: 9, minute: 0 },
    });
  });

  it('skips habits whose space is unknown (I left it)', () => {
    expect(buildReminderPlan({ ...base, habits: [habit({ spaceId: 'gone' })] })).toEqual([]);
  });

  it('skips an invalid stored time', () => {
    expect(buildReminderPlan({ ...base, habits: [habit({ remindAt: '99:99' })] })).toEqual([]);
  });

  it('keeps the repeating reminder when I finished but the time already passed today', () => {
    const plan = buildReminderPlan({
      ...base,
      now: new Date(2026, 11, 15, 10, 0),
      finishedToday: new Set(['h1']),
      habits: [habit()],
    });
    expect(plan).toHaveLength(1);
    expect(plan[0].trigger.type).toBe('daily');
  });

  it('skips today (one-off reminders from tomorrow) when I finished and the time is ahead', () => {
    const plan = buildReminderPlan({
      ...base,
      finishedToday: new Set(['h1']),
      habits: [habit()],
    });
    expect(plan).toHaveLength(OFFSET_DAYS);
    expect(plan.every((p) => p.trigger.type === 'date')).toBe(true);
    const first = plan[0].trigger;
    expect(first.type === 'date' && first.at).toEqual(new Date(2026, 11, 16, 9, 0));
    expect(plan[0].identifier).toBe('habit:h1:2026-12-16');
    expect(new Set(plan.map((p) => p.identifier)).size).toBe(OFFSET_DAYS);
  });

  it('keeps repeating when only a different habit is finished', () => {
    const plan = buildReminderPlan({
      ...base,
      finishedToday: new Set(['h2']),
      habits: [habit()],
    });
    expect(plan[0].trigger.type).toBe('daily');
  });

  it('never puts a person name in the text', () => {
    const [p] = buildReminderPlan({ ...base, habits: [habit()] });
    expect(p.body).not.toMatch(/\{/);
  });
});
