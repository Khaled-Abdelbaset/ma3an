/** MA3-322 (V6-2): what is in front of the camera in each of the three views, and where it looks. */
import { clamp, type Rig, type Walk } from './camera';
import type { Scene } from './frame';
import { cellOf, type Bough, type Leaf, type Tree, type Vec } from './model';
import { SPRITE } from './sheet';

/** How many photos hang in a month; the rest are in the strip below. */
export const MAX_CARDS = 8;

const NONE: ReadonlySet<string> = new Set();

export type Place = 'forest' | 'tree' | 'month';

function memorySprites(
  leaves: readonly Leaf[],
  today: string,
  size: number,
  fresh: ReadonlySet<string>,
): Scene['sprites'] {
  const sprites: Scene['sprites'] = [];
  for (const { x, y, z, from, memory } of leaves) {
    const cell = cellOf(memory, today);
    if (cell === SPRITE.today)
      sprites.push({ x, y, z, cell: SPRITE.glow, size: size * 2.6, turn: 0 });
    if (fresh.has(memory.id)) {
      sprites.push({ x, y, z, cell: SPRITE.glow, size, turn: 0, fresh: 2 });
      sprites.push({ x, y, z, cell, size: size * 1.35, turn: 0, fresh: 1, from });
    } else sprites.push({ x, y, z, cell, size, turn: 0, from });
  }
  return sprites;
}

/** The wood, blossom and memories of the trees shown. */
export function sceneOf(trees: readonly Tree[], today: string, fresh = NONE): Scene {
  const scene: Scene = { limbs: [], sprites: [], cards: [], feet: [] };
  for (const tree of trees) {
    scene.feet.push(tree.foot);
    for (const limb of tree.limbs) scene.limbs.push(limb);
    for (const sprite of tree.sprites) scene.sprites.push(sprite);
    for (const sprite of memorySprites(tree.leaves, today, 0.38, fresh)) scene.sprites.push(sprite);
  }
  return scene;
}

/** The newest photos of a month, to show as leaves. */
export function photoLeaves(bough: Bough): Leaf[] {
  return bough.leaves
    .filter((l) => l.memory.photoUri)
    .sort((a, b) => b.memory.day.localeCompare(a.memory.day))
    .slice(0, MAX_CARDS);
}

export function boughScene(bough: Bough, today: string, fresh = NONE): Scene {
  const photos = photoLeaves(bough);
  const carded: ReadonlySet<Vec> = new Set(photos.map((leaf) => leaf.from));
  return {
    feet: [bough.foot],
    limbs: bough.limbs,
    sprites: bough.sprites.concat(
      // A photo leaf is the memory's leaf, so no painted one hides behind it.
      memorySprites(bough.leaves, today, 0.48, fresh).filter(
        (s) => !s.from || s.fresh || !carded.has(s.from),
      ),
    ),
    // The photo is a leaf of its own, on the twig where the memory sits.
    cards: photos.map((leaf, image) => ({
      x: leaf.x,
      y: leaf.y,
      z: leaf.z,
      from: leaf.from,
      image,
      size: 0.48,
    })),
  };
}

export function treeRig(tree: Tree, angle: number): Rig {
  const size = tree.branches[0].tip.y - tree.at.y;
  return [tree.at.x, tree.at.y + size * 0.85, tree.at.z, angle, 5.5 + size * 2.1, 2.2];
}

/** The camera opens high on the bough, at the latest days. */
export function boughRig(bough: Bough, angle = 0): Rig {
  const [low, high] = boughClimb(bough);
  return [0, clamp(bough.height - 2.5, low, high), 0, angle, 10.5, 0.6];
}

export function boughClimb(bough: Bough): [number, number] {
  return [3, Math.max(3, bough.height - 2)];
}

/** On the path, short of the newest tree, looking along the forest to it from the oldest side. */
export function forestRig(trees: readonly Tree[]): Rig {
  const last = trees[trees.length - 1].at;
  const eyeZ = last.z - 30;
  const distance = 14;
  return [2, 4.6, eyeZ + distance, 0, distance, 1.2];
}

export function forestBounds(trees: readonly Tree[]): Walk {
  const far = trees[trees.length - 1].at.z;
  return { minX: -16, maxX: 22, minZ: -34, maxZ: far + 8 };
}
