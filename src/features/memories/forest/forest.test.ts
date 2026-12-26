import type { Memory } from '../types';
import { nearestAngle, orbitRig, project, viewOf, walkRig, type Rig } from './camera';
import { frame } from './frame';
import { buildBough, buildForest, buildTree, cellOf, forestYears, stageOf } from './model';
import { boughScene, MAX_CARDS, sceneOf, treeRig } from './scene';
import { SPRITE } from './sheet';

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
