/**
 * MA3-322 (V6-2): one picture of the forest as a list of things to draw, farthest first. The
 * phone paints it with Skia; scripts/memory-forest/preview.js paints the same list in a browser.
 */
import { project, type View } from './camera';
import type { Foot, Limb, Sprite, Vec } from './model';

export type Card = Vec & { image: number; size: number; from: Vec };

export type Scene = { limbs: Limb[]; sprites: Sprite[]; cards: Card[]; feet: Foot[] };

export type Draw =
  | { kind: 0; depth: number; cell: number; x: number; y: number; half: number; turn: number }
  /** Wood: `width` at (x, y), `width2` at (x2, y2), `v` and `v2` how far along the bark. */
  | {
      kind: 1;
      depth: number;
      x: number;
      y: number;
      x2: number;
      y2: number;
      width: number;
      width2: number;
      v: number;
      v2: number;
    }
  | { kind: 2; depth: number; image: number; x: number; y: number; half: number }
  /** The stalk from the wood (x, y) down into what hangs there (x2, y2). */
  | { kind: 3; depth: number; x: number; y: number; x2: number; y2: number; width: number };

/** A stalk reaches into its leaf this far above its middle, in half widths. */
const HOLD = { painted: 0.45, photo: 1.15 };

/** What hangs is drawn a little towards the eye, so blossom beside it does not hide it. */
const FORWARD = 1.7;

/** Out a little past full size, then settling. */
export function grown(t: number): number {
  'worklet';
  const u = t - 1;
  return 1 + u * u * (2.7 * u + 1.7);
}

/** `grow` runs 0..1 while what has just arrived comes into leaf. */
export function frame(view: View, scene: Scene, grow = 1): Draw[] {
  'worklet';
  const list: Draw[] = [];
  const width = view.cx * 2;
  const height = view.cy * 2;
  for (let i = 0; i < scene.sprites.length; i++) {
    const s = scene.sprites[i];
    const p = project(view, s);
    if (!p) continue;
    let half = s.size * p.k;
    if (s.fresh === 1) half *= grown(grow);
    else if (s.fresh === 2) half *= Math.sin(Math.PI * grow) * 4;
    if (half < 0.7 || p.x < -half || p.x > width + half || p.y < -half || p.y > height + half) {
      continue;
    }
    const depth = s.from ? p.depth - FORWARD : p.depth;
    const from = s.from && s.fresh !== 2 ? project(view, s.from) : null;
    if (from) {
      const y2 = p.y - half * HOLD.painted;
      list.push({ kind: 3, depth, x: from.x, y: from.y, x2: p.x, y2, width: 0.07 * p.k });
    }
    list.push({ kind: 0, depth, cell: s.cell, x: p.x, y: p.y, half, turn: s.turn });
  }
  for (let i = 0; i < scene.limbs.length; i++) {
    const limb = scene.limbs[i];
    const a = project(view, limb.a);
    const b = project(view, limb.b);
    if (!a || !b) continue;
    const long = Math.hypot(limb.b.x - limb.a.x, limb.b.y - limb.a.y, limb.b.z - limb.a.z);
    list.push({
      kind: 1,
      depth: (a.depth + b.depth) / 2,
      x: a.x,
      y: a.y,
      x2: b.x,
      y2: b.y,
      width: limb.r * 2 * a.k,
      width2: limb.to * 2 * b.k,
      v: limb.v,
      v2: limb.v + long,
    });
  }
  for (let i = 0; i < scene.cards.length; i++) {
    const card = scene.cards[i];
    const p = project(view, card);
    if (!p) continue;
    const depth = p.depth - FORWARD;
    const half = card.size * p.k;
    const from = project(view, card.from);
    if (from) {
      const y2 = p.y - half * HOLD.photo;
      list.push({ kind: 3, depth, x: from.x, y: from.y, x2: p.x, y2, width: 0.08 * p.k });
    }
    list.push({ kind: 2, depth, image: card.image, x: p.x, y: p.y, half });
  }
  list.sort((a, b) => b.depth - a.depth);
  return list;
}
