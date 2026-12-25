import { dayOfTop } from './floating-day';
import type { ThreadItem } from './logic';

const message = (createdAt: Date): ThreadItem => ({
  type: 'message',
  key: createdAt.toISOString(),
  mine: true,
  text: 'hi',
  stickerId: null,
  deleted: false,
  createdAt: createdAt.toISOString(),
  tick: null,
  error: null,
  clientId: createdAt.toISOString(),
  id: createdAt.toISOString(),
});

const seen = (item: ThreadItem, index: number | null) => ({ item, index });

describe('dayOfTop', () => {
  it('takes the row with the highest index, which is at the top of an inverted list', () => {
    const newer = message(new Date(2026, 11, 25, 9));
    const older = message(new Date(2026, 11, 23, 9));
    expect(dayOfTop([seen(older, 4), seen(newer, 1)])).toBe('2026-12-23');
    expect(dayOfTop([seen(newer, 1), seen(older, 4)])).toBe('2026-12-23');
  });

  it("uses the phone's local day, late at night too", () => {
    expect(dayOfTop([seen(message(new Date(2026, 11, 24, 23, 59)), 0)])).toBe('2026-12-24');
  });

  it('reads the day of a separator at the top', () => {
    const separator: ThreadItem = { type: 'day', key: 'day', day: '2026-12-20' };
    expect(dayOfTop([seen(message(new Date(2026, 11, 20, 9)), 2), seen(separator, 3)])).toBe(
      '2026-12-20',
    );
  });

  it('says nothing when nothing is in sight', () => {
    expect(dayOfTop([])).toBeNull();
    expect(dayOfTop([seen(message(new Date(2026, 11, 25)), null)])).toBeNull();
  });
});
