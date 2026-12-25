import { isDue, isOverdue } from './schedule';

const now = Date.parse('2026-12-25T12:00:00Z');
const daysAgo = (n: number) => new Date(now - n * 86_400_000).toISOString();

it('is due after its period, and never when off', () => {
  expect(isDue('daily', null, now)).toBe(true);
  expect(isDue('daily', daysAgo(0.5), now)).toBe(false);
  expect(isDue('weekly', daysAgo(8), now)).toBe(true);
  expect(isDue('monthly', daysAgo(29), now)).toBe(false);
  expect(isDue('off', null, now)).toBe(false);
});

it('warns after two missed periods', () => {
  expect(isOverdue('daily', daysAgo(1.5), now)).toBe(false);
  expect(isOverdue('daily', daysAgo(2), now)).toBe(true);
  expect(isOverdue('off', daysAgo(400), now)).toBe(false);
});
