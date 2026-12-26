import { notificationPath } from '@/features/push/routing';
import { isForOpenRoom, setOpenRoom } from '@/features/room/active-room';

import type { SpecialDate } from './logic';
import { MAX_DATE_REMINDERS, buildDateReminders } from './reminders';

const date = (over: Partial<SpecialDate>): SpecialDate => ({
  id: 'a',
  spaceId: 's',
  title: 'Trip',
  date: '2027-03-10',
  time: null,
  kind: 'countdown',
  icon: 'heart',
  offsets: [0, 1],
  showOnHome: false,
  ...over,
});

const plan = (dates: SpecialDate[], now: Date, today: string) =>
  buildDateReminders(dates, today, now).map((r) => r.identifier);

it('reminds before and on the day, at 9 in the morning', () => {
  const [before, onDay] = buildDateReminders([date({})], '2027-03-01', new Date(2027, 2, 1));
  expect(before.trigger.at).toEqual(new Date(2027, 2, 9, 9, 0));
  expect(onDay.trigger.at).toEqual(new Date(2027, 2, 10, 9, 0));
  expect(onDay.title).toBe('Trip');
  // Neither the text nor the data carries the day itself.
  expect(`${onDay.body}${JSON.stringify(onDay.data)}`).not.toContain('2027');
});

it('drops what is already past', () => {
  expect(plan([date({})], new Date(2027, 2, 10, 8), '2027-03-10')).toEqual(['date:a:2027-03-10:0']);
  expect(plan([date({})], new Date(2027, 2, 11), '2027-03-11')).toEqual([]);
});

it('keeps two years of an anniversary', () => {
  const yearly = date({ kind: 'anniversary', date: '2020-05-01', offsets: [0] });
  expect(plan([yearly], new Date(2027, 4, 1, 12), '2027-05-01')).toEqual(['date:a:2028-05-01:0']);
  expect(plan([yearly], new Date(2027, 0, 1), '2027-01-01')).toEqual([
    'date:a:2027-05-01:0',
    'date:a:2028-05-01:0',
  ]);
});

it('reminds of the next two milestones of days together', () => {
  const together = date({ kind: 'together', date: '2027-01-01', offsets: [0] });
  expect(plan([together], new Date(2027, 4, 1), '2027-05-01')).toEqual([
    'date:a:2028-01-01:0',
    'date:a:2028-05-15:0',
  ]);
});

it('keeps the soonest when there are too many', () => {
  const many = Array.from({ length: 50 }, (_, i) => date({ id: `d${i}`, offsets: [0, 1, 3] }));
  const result = buildDateReminders(many, '2027-01-01', new Date(2027, 0, 1));
  expect(result).toHaveLength(MAX_DATE_REMINDERS);
});

it('opens the dates from a tap, and shows even with the chat open', () => {
  const data = buildDateReminders([date({})], '2027-03-01', new Date(2027, 2, 1))[0].data;
  expect(notificationPath(data)).toBe('/spaces/[id]/room-dates');
  setOpenRoom('s');
  expect(isForOpenRoom(data)).toBe(false);
  setOpenRoom(null);
});
