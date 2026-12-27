import type { Memory } from '../types';
import { arrivals } from './arrivals';
import { nearestAngle, orbitRig, project, viewOf, walkRig, type Rig } from './camera';
import { frame, grown } from './frame';
import {
  buildBough,
  buildForest,
  buildTree,
  type Limb,
  type Vec,
  cellOf,
  forestYears,
  seasonOf,
  stageOf,
} from './model';
import { boughRig, boughScene, MAX_CARDS, sceneOf, treeRig } from './scene';
import { SPRITE } from './sheet';
import { skyAt } from './sky';

const TODAY = '2026-12-26';
const SIZE = { width: 390, height: 780 };

function memory(id: number, over: Partial<Memory> = {}): Memory {
  return {
    id: String(id),
    kind: 'moment',
    day: '2026-03-04',
    time: null,
    title: 't',
    note: null,
    photoUri: null,
    authorId: 'me',
    mine: true,
    locked: false,
    createdAt: `2026-03-04T10:00:${String(id % 60).padStart(2, '0')}Z`,
    ...over,
  };
}

/** More than one a day, all year. */
const year = Array.from({ length: 500 }, (_, i) =>
  memory(i, {
    day: `2026-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`,
  }),
);

describe('the trees', () => {
  it('hang every memory, on its own month', () => {
    const tree = buildTree(2026, year, TODAY);
    expect(new Set(tree.leaves.map((l) => l.memory.id)).size).toBe(500);
    expect(tree.branches).toHaveLength(12);
    expect(tree.branches.reduce((sum, b) => sum + b.count, 0)).toBe(500);
  });

  it('give every memory of a month a place on its bough, days going up', () => {
    const many = Array.from({ length: 90 }, (_, i) =>
      memory(i, { day: `2026-03-${String((i % 30) + 1).padStart(2, '0')}` }),
    );
    const bough = buildBough(2026, 3, many, TODAY);
    expect(new Set(bough.leaves.map((l) => l.memory.id)).size).toBe(90);
    const places = new Set(bough.leaves.map((l) => `${l.x.toFixed(3)} ${l.y.toFixed(3)}`));
    expect(places.size).toBe(90);
    const heights = bough.days.map((d) => d.at.y);
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
    expect(Math.min(...bough.leaves.map((l) => l.y))).toBeGreaterThan(0);
    expect(bough.height).toBeGreaterThan(Math.max(...heights));
  });

  it('are the same every time and only grow', () => {
    expect(buildTree(2026, year, TODAY)).toEqual(buildTree(2026, year, TODAY));
    expect([0, 1, 5, 15, 40].map(stageOf)).toEqual([
      'seed',
      'sprout',
      'young',
      'blooming',
      'grand',
    ]);
  });

  it('stand one for every year with something, and always this one', () => {
    const list = [memory(1, { day: '2024-05-01' }), memory(2, { day: '2028-01-01' })];
    expect(forestYears(list, TODAY)).toEqual([2024, 2026, 2028]);
    const trees = buildForest(list, TODAY);
    expect(trees.map((t) => t.at.z)).toEqual([0, 15, 30]);
    expect(buildForest([], TODAY)).toHaveLength(1);
  });

  it('show what each memory is', () => {
    expect(cellOf(memory(1), TODAY)).toBe(SPRITE.memory);
    expect(cellOf(memory(1, { day: TODAY }), TODAY)).toBe(SPRITE.today);
    expect(cellOf(memory(1, { day: '2027-01-01' }), TODAY)).toBe(SPRITE.bud);
    expect(cellOf(memory(1, { kind: 'anniversary' }), TODAY)).toBe(SPRITE.heart);
    expect(cellOf(memory(1, { kind: 'letter', locked: true }), TODAY)).toBe(SPRITE.sealed);
    expect(cellOf(memory(1, { kind: 'letter' }), TODAY)).toBe(SPRITE.letter);
  });

  it('hang only a few photos on a bough', () => {
    const photos = Array.from({ length: 20 }, (_, i) => memory(i, { photoUri: `file:///${i}` }));
    expect(boughScene(buildBough(2026, 3, photos, TODAY), TODAY).cards).toHaveLength(MAX_CARDS);
  });
});

describe('what hangs', () => {
  /** How far a point is from the nearest length of wood. */
  const fromWood = (p: Vec, limbs: readonly Limb[]) =>
    Math.min(
      ...limbs.map(({ a, b }) => {
        const d = [b.x - a.x, b.y - a.y, b.z - a.z];
        const q = [p.x - a.x, p.y - a.y, p.z - a.z];
        const along = d.reduce((s, v, i) => s + v * q[i], 0) / d.reduce((s, v) => s + v * v, 0);
        const t = Math.max(0, Math.min(1, along));
        return Math.hypot(...q.map((v, i) => v - d[i] * t));
      }),
    );
  const many = Array.from({ length: 20 }, (_, i) =>
    memory(i, { day: `2026-03-0${(i % 3) + 1}`, photoUri: i % 2 ? `file:///${i}` : null }),
  );

  it('grows out of the wood and hangs below it, on a bough and on a tree', () => {
    for (const { leaves, limbs } of [
      buildBough(2026, 3, many, TODAY),
      buildTree(2026, many, TODAY),
    ]) {
      expect(leaves).toHaveLength(20);
      for (const leaf of leaves) {
        expect(fromWood(leaf.from, limbs)).toBeLessThan(0.05);
        expect(leaf.y).toBeLessThan(leaf.from.y);
      }
    }
  });

  it('has a stalk down from the wood to every leaf, drawn just before it', () => {
    const bough = buildBough(2026, 3, many, TODAY);
    const scene = boughScene(bough, TODAY);
    const list = frame(viewOf(boughRig(bough), SIZE), scene);
    const stalks = list.flatMap((d, i) => (d.kind === 3 ? [[d, list[i + 1]] as const] : []));
    expect(stalks.length).toBeGreaterThan(0);
    for (const [stalk, leaf] of stalks) {
      if (stalk.kind !== 3 || (leaf.kind !== 0 && leaf.kind !== 2)) throw new Error('no leaf');
      expect(leaf.x).toBeCloseTo(stalk.x2);
      expect(stalk.y2).toBeGreaterThan(stalk.y);
      expect(stalk.y2).toBeLessThan(leaf.y);
    }
    // A photo is its memory's only leaf.
    expect(scene.sprites.filter((s) => s.from)).toHaveLength(20 - scene.cards.length);
  });
});

describe('the wood', () => {
  it('thins without a step, its bark running on from each length to the next', () => {
    for (const { limbs } of [buildBough(2026, 3, [], TODAY), buildTree(2026, [], TODAY)]) {
      const joined = limbs.filter((limb, i) => i > 0 && limbs[i - 1].b === limb.a);
      for (const limb of limbs) expect(limb.to).toBeLessThanOrEqual(limb.r);
      for (const limb of joined) {
        const before = limbs[limbs.indexOf(limb) - 1];
        expect(limb.r).toBeCloseTo(before.to);
        expect(limb.v).toBeGreaterThan(before.v);
      }
    }
  });

  it('shades the ground about each trunk', () => {
    const trees = buildForest([memory(1, { day: '2024-05-01' })], TODAY);
    expect(sceneOf(trees, TODAY).feet.map((f) => f.z)).toEqual(trees.map((t) => t.at.z));
  });
});

describe('the sky', () => {
  const at = (hour: number, minute = 0) => skyAt(hour * 60 + minute);

  it('shows the sun by day and the moon by night, by the clock', () => {
    expect([0, 5, 6, 12, 18, 19, 23].map((h) => at(h).body.sun)).toEqual([
      false,
      false,
      true,
      true,
      true,
      false,
      false,
    ]);
    expect(at(23).night).toBe(true);
    expect(at(12).night).toBe(false);
    expect(at(12).stars).toBe(0);
  });

  it('moves the sun left to right, highest at midday', () => {
    const [morning, midday, evening] = [at(7), at(12, 15), at(18)].map((sky) => sky.body);
    expect(morning.across).toBeLessThan(midday.across);
    expect(midday.across).toBeLessThan(evening.across);
    expect(midday.across).toBeCloseTo(0.5);
    expect(midday.height).toBeCloseTo(1);
    expect(morning.height).toBeLessThan(0.5);
    expect(evening.height).toBeLessThan(0.5);
  });

  it('carries the moon on past midnight', () => {
    expect(at(23, 59).body.across).toBeLessThan(at(0).body.across);
    expect(at(0).body.across - at(23, 59).body.across).toBeLessThan(0.01);
  });

  it('is a whole colour at every minute, with text that can be read', () => {
    for (let minute = 0; minute < 24 * 60; minute++) {
      const sky = skyAt(minute);
      expect(sky.top + sky.bottom).toMatch(/^(#[0-9a-f]{6}){2}$/);
    }
    expect(at(12).lightText).toBe(false);
    expect(at(23).lightText).toBe(true);
  });
});

describe('seasons', () => {
  it('goes by the month, north of the equator', () => {
    expect([1, 3, 6, 9, 12].map(seasonOf)).toEqual([
      'winter',
      'spring',
      'summer',
      'autumn',
      'winter',
    ]);
  });

  it('dresses each branch for its own month', () => {
    const tree = buildTree(2026, [], TODAY);
    const cells = new Set(tree.sprites.map((s) => s.cell));
    expect(cells.has(SPRITE.autumn)).toBe(true);
    expect(cells.has(SPRITE.snow)).toBe(true);
    const autumn = buildBough(2026, 10, [], TODAY).sprites;
    expect(autumn.some((s) => s.cell >= SPRITE.autumn && s.cell < SPRITE.snow)).toBe(true);
    const spring = buildBough(2026, 4, [], TODAY).sprites;
    expect(spring.some((s) => s.cell >= SPRITE.autumn && s.cell <= SPRITE.snow)).toBe(false);
  });
});

describe('a new memory', () => {
  const list = [memory(1), memory(2)];

  it('is what was not there before, never everything at once', () => {
    expect(arrivals(null, list)).toEqual([]);
    expect(arrivals(new Set(['1']), list).map((m) => m.id)).toEqual(['2']);
    expect(arrivals(new Set(['1', '2']), list)).toEqual([]);
    expect(
      arrivals(
        new Set(),
        [1, 2, 3, 4].map((i) => memory(i)),
      ),
    ).toEqual([]);
  });

  it('grows from nothing to its size', () => {
    expect(grown(0)).toBeCloseTo(0);
    expect(grown(1)).toBeCloseTo(1);
    const scene = sceneOf([buildTree(2026, list, TODAY)], TODAY, new Set(['2']));
    expect(scene.sprites.filter((s) => s.fresh === 1)).toHaveLength(1);
    const view = viewOf(treeRig(buildTree(2026, list, TODAY), 0), SIZE);
    expect(frame(view, scene, 0).length).toBeLessThan(frame(view, scene, 1).length + 1);
  });
});

describe('the camera', () => {
  const tree = buildTree(2026, year, TODAY);
  const rig = treeRig(tree, 0);

  it('keeps what it looks at in the middle, all the way round', () => {
    for (const angle of [0, 1, Math.PI, 5]) {
      const turned: Rig = [rig[0], rig[1], rig[2], angle, rig[4], rig[5]];
      const point = project(viewOf(turned, SIZE), { x: rig[0], y: rig[1], z: rig[2] })!;
      expect(point.x).toBeCloseTo(SIZE.width / 2);
      expect(point.y).toBeCloseTo(SIZE.height * 0.46);
    }
  });

  it('does not show what is behind it', () => {
    expect(project(viewOf(rig, SIZE), { x: 0, y: 4, z: -200 })).toBeNull();
  });

  it('draws the far things first', () => {
    const list = frame(viewOf(rig, SIZE), sceneOf([tree], TODAY));
    expect(list.length).toBeGreaterThan(500);
    expect(list.every((d, i) => i === 0 || list[i - 1].depth >= d.depth)).toBe(true);
  });

  it('walks forward and stays inside the forest', () => {
    const within = { minX: -5, maxX: 5, minZ: -30, maxZ: 10 };
    const eye = (r: Rig) => r[2] - Math.cos(r[3]) * r[4];
    const start: Rig = [0, 4, 0, 0, 14, 1];
    expect(eye(walkRig(start, 0, 2, within))).toBeCloseTo(-12);
    expect(eye(walkRig(start, 0, 500, within))).toBeCloseTo(10);
  });

  it('comes no nearer and goes no farther than allowed when going round', () => {
    expect(orbitRig(rig, 0, 1000, 9, 34)[4]).toBe(9);
    expect(orbitRig(rig, 0, -1000, 9, 34)[4]).toBe(34);
  });

  it('turns the short way', () => {
    expect(nearestAngle(6, 0.2)).toBeCloseTo(0.2 + Math.PI * 2);
    expect(nearestAngle(0, 0.2)).toBeCloseTo(0.2);
  });
});
