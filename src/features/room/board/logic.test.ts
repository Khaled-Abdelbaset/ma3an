import {
  addPoint,
  fitBoard,
  fromRow,
  MAX_VALUES,
  myLastStroke,
  reconcile,
  strokesHit,
  toBoard,
  toPath,
  upsert,
  visibleStrokes,
  type Stroke,
} from './logic';

const stroke = (id: string, minute: number, extra: Partial<Stroke> = {}): Stroke => ({
  id,
  authorId: 'me',
  color: 0,
  points: [0, 0, 100, 0],
  createdAt: `2026-12-24T10:${String(minute).padStart(2, '0')}:00+00:00`,
  erased: false,
  ...extra,
});
const ids = (list: Stroke[]) => list.map((s) => s.id);
const erasedCopy = (s: Stroke): Stroke => ({ ...s, points: [], erased: true });

describe('fromRow', () => {
  it('reads a tombstone', () => {
    expect(
      fromRow({
        id: 'a',
        author_id: 'me',
        color: 1,
        points: null,
        created_at: 'x',
        erased_at: 'y',
      }),
    ).toMatchObject({ points: [], erased: true });
  });
});

describe('upsert', () => {
  it('keeps the drawing order, and never brings an erased stroke back', () => {
    const list = upsert(upsert([], stroke('b', 2)), stroke('a', 1));
    expect(ids(list)).toEqual(['a', 'b']);
    const erased = upsert(list, erasedCopy(stroke('a', 1)));
    expect(upsert(erased, stroke('a', 1))[0].erased).toBe(true);
  });
});

describe('reconcile', () => {
  const a = stroke('a', 1);
  const b = stroke('b', 2);

  it("never loses the partner's stroke that arrived while the board was loading", () => {
    const live = stroke('p', 3, { authorId: 'partner' });
    expect(ids(reconcile([a], [a, live], [a]))).toEqual(['a', 'p']);
    // The same on the first load, when nothing was known yet.
    expect(ids(reconcile([], [live], [a]))).toEqual(['a', 'p']);
  });

  it('adds what was drawn while we were away', () => {
    expect(ids(reconcile([a], [a], [a, b]))).toEqual(['a', 'b']);
  });

  it('drops what was erased while we were away', () => {
    expect(ids(reconcile([a, b], [a, b], [b]))).toEqual(['b']);
  });

  it('keeps an erase that arrived while loading, over the older answer', () => {
    const result = reconcile([a], [erasedCopy(a)], [a]);
    expect(result).toEqual([erasedCopy(a)]);
  });
});

describe('visibleStrokes and myLastStroke', () => {
  const mine = stroke('a', 1);
  const theirs = stroke('b', 2, { authorId: 'partner' });

  it('shows saved then pending, without erased or hidden ones', () => {
    const pending = [stroke('c', 0), stroke('a', 1)];
    expect(ids(visibleStrokes([mine, theirs], pending, []))).toEqual(['a', 'b', 'c']);
    expect(ids(visibleStrokes([mine, erasedCopy(theirs)], pending, ['c']))).toEqual(['a']);
  });

  it("undo never picks the partner's stroke", () => {
    expect(myLastStroke([mine, theirs], 'me')?.id).toBe('a');
    expect(myLastStroke([theirs], 'me')).toBeUndefined();
  });
});

describe('addPoint', () => {
  it('ignores a finger that did not move', () => {
    expect(addPoint([10, 10], 11, 11)).toEqual([10, 10]);
  });
  it('thins a very long line instead of growing past the limit', () => {
    let points: number[] = [];
    for (let i = 0; i < 2000; i++) points = addPoint(points, i % 1000, Math.floor(i / 1000) * 50);
    expect(points.length).toBeLessThanOrEqual(MAX_VALUES);
    expect(points.length % 2).toBe(0);
    expect(points.slice(0, 2)).toEqual([0, 0]);
    expect(points.slice(-2)).toEqual([996, 50]);
  });
});

describe('toPath', () => {
  it('draws a line, and a dot for a tap', () => {
    expect(toPath([1, 2, 3, 4])).toBe('M1 2L3 4');
    expect(toPath([1, 2])).toBe('M1 2l0.1 0');
    expect(toPath([])).toBe('');
  });
});

describe('strokesHit', () => {
  const line = stroke('line', 1, { points: [100, 100, 900, 100] });
  const dot = stroke('dot', 2, { points: [500, 800] });

  it('hits a stroke it touches, between two far points too', () => {
    expect(strokesHit([line, dot], { x: 500, y: 110 }, { x: 500, y: 110 })).toEqual(['line']);
    expect(strokesHit([line, dot], { x: 505, y: 795 }, { x: 505, y: 795 })).toEqual(['dot']);
  });
  it('hits a stroke a fast swipe crossed', () => {
    expect(strokesHit([line], { x: 500, y: 0 }, { x: 500, y: 400 })).toEqual(['line']);
  });
  it('misses what is away', () => {
    expect(strokesHit([line, dot], { x: 500, y: 400 }, { x: 600, y: 400 })).toEqual([]);
  });
});

describe('fitBoard and toBoard', () => {
  it('keeps the shape in a wide or a tall space', () => {
    expect(fitBoard(1000, 700)).toEqual({ width: 500, height: 700 });
    expect(fitBoard(500, 2000)).toEqual({ width: 500, height: 700 });
    expect(fitBoard(0, 0)).toEqual({ width: 0, height: 0 });
  });
  it('turns a touch into board units inside the board', () => {
    const size = { width: 500, height: 700 };
    expect(toBoard(250, 350, size)).toEqual({ x: 500, y: 700 });
    expect(toBoard(-5, 900, size)).toEqual({ x: 0, y: 1400 });
  });
});
