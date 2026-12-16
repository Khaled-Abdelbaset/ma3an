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

describe('buildReminderPlan with repeat days (P4)', () => {
  // base.now is Tuesday 2026-12-15 08:00; 2026-12-18 is a Friday.
  it('keeps one daily reminder for an every-day habit, old or new', () => {
    for (const days of [undefined, null, 127]) {
      const plan = buildReminderPlan({ ...base, habits: [habit({ days })] });
      expect(plan.map((p) => p.trigger.type)).toEqual(['daily']);
    }
  });

  it('plans one weekly reminder per chosen weekday, numbered 1 = Sunday', () => {
    const friday = 1 << 5;
    const sunday = 1 << 0;
    const plan = buildReminderPlan({ ...base, habits: [habit({ days: friday | sunday })] });
    expect(plan.map((p) => p.identifier)).toEqual(['habit:h1:w0', 'habit:h1:w5']);
    expect(plan.map((p) => p.trigger)).toEqual([
      { type: 'weekly', weekday: 1, hour: 9, minute: 0 },
      { type: 'weekly', weekday: 6, hour: 9, minute: 0 },
    ]);
  });

  it('uses the same text on every scheduled day', () => {
    const plan = buildReminderPlan({ ...base, habits: [habit({ days: 0b0101010 })] });
    expect(new Set(plan.map((p) => `${p.title}|${p.body}`)).size).toBe(1);
    expect(plan.length).toBe(3);
  });

  it('plans exact one-off days while a changed schedule has not started', () => {
    // Friday only, starting 2026-12-18: until then it still repeats every day.
    const plan = buildReminderPlan({
      ...base,
      habits: [habit({ days: 1 << 5, daysFrom: '2026-12-18' })],
    });
    const days = plan.map((p) => p.identifier.slice('habit:h1:'.length));
    expect(days.slice(0, 4)).toEqual(['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']);
    // after the start day only Fridays remain
    expect(days.slice(4)).toEqual(['2026-12-25']);
    expect(plan.every((p) => p.trigger.type === 'date')).toBe(true);
  });

  it('skips unscheduled days when I finished a weekday habit today', () => {
    const plan = buildReminderPlan({
      ...base,
      habits: [habit({ days: 1 << 5 })],
      finishedToday: new Set(['h1']),
    });
    expect(plan.map((p) => p.identifier)).toEqual(['habit:h1:2026-12-18']);
  });
});
