import type { Memory } from '../types';
import { KEEPSAKE_SIZE, SCENE, SLOTS } from './layout';
import { growth, hangingPages, isResting, keepsakeOf } from './logic';

const TODAY = '2026-12-25';

function memory(over: Partial<Memory> = {}): Memory {
  return {
    id: '1',
    kind: 'moment',
    day: '2026-01-10',
    time: null,
    title: 'Walk',
    note: null,
    photoUri: null,
    authorId: 'me',
    mine: true,
    locked: false,
    createdAt: '2026-01-10T10:00:00Z',
    ...over,
  };
}

describe('growth', () => {
  it('goes through the stages as memories are added', () => {
    expect([0, 1, 4, 5, 14, 15, 39, 40, 400].map((n) => growth(n).stage)).toEqual([
      'seed',
      'sprout',
      'sprout',
      'young',
      'young',
      'blooming',
      'blooming',
      'grand',
      'grand',
    ]);
  });

  it('says what is left to the next stage', () => {
    expect(growth(12)).toEqual({ stage: 'young', next: 'blooming', left: 3, progress: 0.7 });
    expect(growth(50)).toEqual({ stage: 'grand', next: null, left: 0, progress: 1 });
  });
});

describe('keepsakes', () => {
  it('chooses the ornament from the kind, the day and the photo', () => {
    expect(keepsakeOf(memory(), TODAY)).toBe('note');
    expect(keepsakeOf(memory({ photoUri: 'file:///a.jpg' }), TODAY)).toBe('photo');
    expect(keepsakeOf(memory({ kind: 'anniversary' }), TODAY)).toBe('heart');
    expect(keepsakeOf(memory({ kind: 'trip', day: '2027-01-01' }), TODAY)).toBe('bud');
    expect(keepsakeOf(memory({ kind: 'letter', day: '2027-01-01' }), TODAY)).toBe('envelope');
    expect(keepsakeOf(memory({ kind: 'letter', locked: true }), TODAY)).toBe('envelope');
    expect(keepsakeOf(memory({ kind: 'letter' }), TODAY)).toBe('letter');
  });

  it('hangs sealed letters first, then the memories added last', () => {
    const list = [
      memory({ id: 'old', createdAt: '2026-01-01T00:00:00Z' }),
      memory({ id: 'new', createdAt: '2026-12-01T00:00:00Z' }),
      memory({ id: 'later', kind: 'letter', day: '2028-01-01' }),
      memory({ id: 'soon', kind: 'letter', day: '2027-01-01' }),
    ];
    expect(hangingPages(list, 3, TODAY).map((page) => page.map((m) => m.id))).toEqual([
      ['soon', 'later', 'new'],
      ['old'],
    ]);
    expect(hangingPages(list, 0, TODAY)).toEqual([]);
  });

  it('leaves no memory out of reach, however many there are', () => {
    const list = Array.from({ length: 400 }, (_, i) =>
      memory({ id: String(i), kind: i % 40 === 0 ? 'letter' : 'moment', locked: i % 40 === 0 }),
    );
    for (const stage of ['sprout', 'young', 'blooming', 'grand'] as const) {
      const pages = hangingPages(list, SLOTS[stage].length, TODAY);
      expect(new Set(pages.flat().map((m) => m.id)).size).toBe(400);
      expect(pages.every((page) => page.length <= SLOTS[stage].length)).toBe(true);
    }
  });
});

describe('resting', () => {
  const now = Date.parse('2026-12-25T12:00:00Z');

  it('is only for a tree that has memories and got none for a month', () => {
    expect(isResting([], now)).toBe(false);
    expect(isResting([memory({ createdAt: '2026-12-01T00:00:00Z' })], now)).toBe(false);
    expect(isResting([memory({ createdAt: '2026-10-01T00:00:00Z' })], now)).toBe(true);
  });
});

describe('layout', () => {
  it('keeps every rope and what it holds inside the picture', () => {
    const widest = Math.max(...Object.values(KEEPSAKE_SIZE).map((s) => s.width));
    const tallest = Math.max(...Object.values(KEEPSAKE_SIZE).map((s) => s.height));
    for (const slot of Object.values(SLOTS).flat()) {
      expect(slot.x - widest / 2).toBeGreaterThanOrEqual(0);
      expect(slot.x + widest / 2).toBeLessThanOrEqual(SCENE.width);
      expect(slot.top).toBeGreaterThan(slot.anchor);
      expect(slot.top + tallest).toBeLessThanOrEqual(SCENE.height);
    }
  });
});
