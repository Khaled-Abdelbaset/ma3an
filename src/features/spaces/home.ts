/** R4: pure helpers for the home screen (progress ring, summary line, avatars, card tint). */

import { luminance, readableTextColor } from './appearance';
import type { SpaceSummary } from './types';

/** 0..1 for the ring; a space with no tasks shows an empty ring. */
export function progressFraction(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(1, Math.max(0, done / total));
}

export type HomeTotals = { spaces: number; done: number; total: number; bestStreak: number };

/** Numbers for the header summary across every space. */
export function homeTotals(spaces: SpaceSummary[]): HomeTotals {
  return spaces.reduce<HomeTotals>(
    (sum, s) => ({
      spaces: sum.spaces + 1,
      done: sum.done + s.progress.done,
      total: sum.total + s.progress.total,
      bestStreak: Math.max(sum.bestStreak, s.streak),
    }),
    { spaces: 0, done: 0, total: 0, bestStreak: 0 },
  );
}

/** The first `max` avatars and how many more there are. */
export function avatarOverflow<T>(items: T[], max: number): { shown: T[]; extra: number } {
  return { shown: items.slice(0, max), extra: Math.max(0, items.length - max) };
}

export type CardTone = {
  background: string;
  text: '#000000' | '#FFFFFF';
  /** Secondary text with enough contrast on `background`. */
  muted: string;
  /** Track and accent color for the ring. */
  ring: string;
};

/**
 * Colors for a card that uses the space color. Text is black or white by luminance (the same
 * rule as the Today screen); the muted text is that color at 75% so it stays AA on every
 * palette color. Returns null when the space has no valid color (use the theme surface).
 */
export function cardTone(color: string | null): CardTone | null {
  if (!color || !/^#[0-9A-Fa-f]{6}$/.test(color)) return null;
  const text = readableTextColor(color);
  return {
    background: color,
    text,
    muted: text === '#000000' ? 'rgba(0,0,0,0.72)' : 'rgba(255,255,255,0.82)',
    ring: text,
  };
}

/** True for a dark space color (used to pick the ring track). */
export function isDarkColor(color: string): boolean {
  return luminance(color) <= 0.179;
}
