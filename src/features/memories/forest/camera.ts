/**
 * MA3-322 (V6-2): where the forest is seen from, and where each thing lands on the screen. Pure,
 * and marked as worklets so it also runs on the screen's own thread while a finger moves.
 */
import type { Vec } from './model';

/**
 * The camera as six numbers, so that a move from one view to another is one animation:
 * the point looked at (x, y, z), the angle round it, the distance from it, and how far above it.
 */
export type Rig = [number, number, number, number, number, number];

export type Size = { width: number; height: number };

export type View = {
  x: number;
  y: number;
  z: number;
  sin: number;
  cos: number;
  sinPitch: number;
  cosPitch: number;
  focal: number;
  cx: number;
  cy: number;
};

/** Nearer than this is behind the eye. */
export const NEAR = 1.2;

export function viewOf(rig: Rig, size: Size): View {
  'worklet';
  const [x, y, z, angle, distance, lift] = rig;
  const pitch = Math.atan2(lift, distance);
  return {
    x: x - Math.sin(angle) * distance,
    y: y + lift,
    z: z - Math.cos(angle) * distance,
    sin: Math.sin(angle),
    cos: Math.cos(angle),
    sinPitch: Math.sin(pitch),
    cosPitch: Math.cos(pitch),
    focal: Math.min(size.width * 1.45, size.height),
    cx: size.width / 2,
    // A little above the middle: the controls cover the bottom.
    cy: size.height * 0.46,
  };
}

/** Screen x and y, the depth, and screen points per tree unit there. Null behind the eye. */
export function project(
  view: View,
  p: Vec,
): { x: number; y: number; depth: number; k: number } | null {
  'worklet';
  const dx = p.x - view.x;
  const dy = p.y - view.y;
  const dz = p.z - view.z;
  const right = dx * view.cos - dz * view.sin;
  const ahead = dx * view.sin + dz * view.cos;
  const up = dy * view.cosPitch + ahead * view.sinPitch;
  const depth = ahead * view.cosPitch - dy * view.sinPitch;
  if (depth < NEAR) return null;
  const k = view.focal / depth;
  return { x: view.cx + right * k, y: view.cy - up * k, depth, k };
}

/** Where the far ground meets the sky. */
export function horizonY(view: View): number {
  'worklet';
  return view.cy - (view.focal * view.sinPitch) / view.cosPitch;
}

export const clamp = (value: number, from: number, to: number) => {
  'worklet';
  return Math.max(from, Math.min(to, value));
};

export type Walk = { minX: number; maxX: number; minZ: number; maxZ: number };

/** Turning on the spot and stepping forward, as a person walks. */
export function walkRig(rig: Rig, turn: number, step: number, within: Walk): Rig {
  'worklet';
  const [x, y, z, angle, distance, lift] = rig;
  const eyeX = x - Math.sin(angle) * distance;
  const eyeZ = z - Math.cos(angle) * distance;
  const next = angle + turn;
  const toX = clamp(eyeX + Math.sin(next) * step, within.minX, within.maxX);
  const toZ = clamp(eyeZ + Math.cos(next) * step, within.minZ, within.maxZ);
  return [
    toX + Math.sin(next) * distance,
    y,
    toZ + Math.cos(next) * distance,
    next,
    distance,
    lift,
  ];
}

/** Going round a tree, nearer or farther. */
export function orbitRig(rig: Rig, turn: number, nearer: number, from: number, to: number): Rig {
  'worklet';
  const [x, y, z, angle, distance, lift] = rig;
  const next = clamp(distance - nearer, from, to);
  return [x, y, z, angle + turn, next, (lift * next) / distance];
}

/** Going round a bough, and up and down it. */
export function climbRig(rig: Rig, turn: number, rise: number, from: number, to: number): Rig {
  'worklet';
  const [x, y, z, angle, distance, lift] = rig;
  return [x, clamp(y + rise, from, to), z, angle + turn, distance, lift];
}

/** The angle closest to `from` that looks the way `to` does, so a move never spins round. */
export function nearestAngle(from: number, to: number): number {
  const turn = Math.PI * 2;
  return to + Math.round((from - to) / turn) * turn;
}
