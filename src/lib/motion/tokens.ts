/**
 * Motion tokens (docs/DESIGN_AND_ANIMATIONS.md § 1.2). Pure data with no React Native import, so
 * Animated, Reanimated and tests can all read them. Durations are milliseconds.
 *
 * `Motion` in `src/constants/theme.ts` is the older, shorter set used by existing screens; new
 * work takes its numbers from here.
 */
export const motion = {
  /** Taps, toggles, small state changes. */
  fast: 150,
  /** Bubbles appearing, cards expanding. */
  base: 250,
  /** Screen transitions, reveals. */
  slow: 450,
  /** Full-screen effects (hearts, confetti): 1.2 to 2 s. */
  celebrate: 1600,
} as const;

/** Allowed range of a `celebrate` effect. */
export const CELEBRATE_RANGE = { min: 1200, max: 2000 } as const;

/** Spring parameters. Mass 1; both work with Animated.spring and Reanimated's withSpring. */
export const spring = {
  /** Bubbles, cards. */
  soft: { damping: 18, stiffness: 180, mass: 1 },
  /** Stickers, reactions, checkmarks. */
  bouncy: { damping: 10, stiffness: 220, mass: 1 },
} as const;

/** Cubic bezier control points `[x1, y1, x2, y2]`; turn them into an easing with `Easing.bezier`. */
export const easing = {
  /** Things that move between two resting places. */
  standard: [0.2, 0, 0, 1],
  /** Things entering the screen: start fast, settle slowly. */
  enter: [0, 0, 0, 1],
  /** Things leaving the screen: start slowly, end fast. */
  exit: [0.3, 0, 1, 1],
  linear: [0, 0, 1, 1],
} as const;

export type EasingName = keyof typeof easing;
export type SpringName = keyof typeof spring;
export type MotionName = keyof typeof motion;

/** Particle effects never draw more than this many particles (60 fps on a mid-range phone). */
export const MAX_PARTICLES = 60;

/** Under reduced motion every animation is at most this long, and only fades. */
export const REDUCED_FADE_MS = 100;
