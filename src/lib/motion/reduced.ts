import { MAX_PARTICLES, REDUCED_FADE_MS } from './tokens';

/**
 * What an effect may do under the phone's "remove animations" setting: short fades only,
 * no particles, no loops. Haptics are not part of this; they follow their own setting.
 */
export type MotionPolicy = {
  reduced: boolean;
  /** Scale, slide, spring and pulse are allowed. */
  transforms: boolean;
  /** Looping ambient motion (pulse, shimmer) is allowed. */
  loops: boolean;
  /** Most particles an effect may draw; 0 under reduced motion. */
  maxParticles: number;
};

export function motionPolicy(reduced: boolean): MotionPolicy {
  return reduced
    ? { reduced, transforms: false, loops: false, maxParticles: 0 }
    : { reduced, transforms: true, loops: true, maxParticles: MAX_PARTICLES };
}

/** A duration to animate with: unchanged normally, a short fade at most when motion is reduced. */
export function resolveDuration(ms: number, reduced: boolean): number {
  const safe = Math.max(0, ms);
  return reduced ? Math.min(safe, REDUCED_FADE_MS) : safe;
}

/** Clamps a requested particle count to the 60 cap (and to 0 under reduced motion). */
export function particleBudget(requested: number, reduced: boolean): number {
  if (reduced) return 0;
  if (!Number.isFinite(requested)) return 0;
  return Math.min(MAX_PARTICLES, Math.max(0, Math.floor(requested)));
}
