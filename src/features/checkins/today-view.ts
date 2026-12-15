import type { SpaceBackground } from '@/features/spaces/appearance';

import type { CheckinRow, HabitRow } from './types';

/** Pure view rules for the redesigned Today screen (R5). No I/O, no React. */

/** My own progress in one section: habits I finished out of habits in the section. */
export function sectionProgress(
  habits: Pick<HabitRow, 'id'>[],
  checkins: Pick<CheckinRow, 'habit_id' | 'user_id' | 'completed_at'>[],
  userId: string | undefined,
): { done: number; total: number } {
  if (!userId) return { done: 0, total: habits.length };
  const finished = new Set(
    checkins.filter((c) => c.user_id === userId && c.completed_at !== null).map((c) => c.habit_id),
  );
  return { done: habits.filter((h) => finished.has(h.id)).length, total: habits.length };
}

/** 0..1 for the done-together ring. Nothing counted yet is an empty ring, not NaN. */
export function togetherRatio(done: number, counted: number): number {
  if (counted <= 0) return 0;
  return Math.min(1, Math.max(0, done / counted));
}

/** Day of the week (0 = Sunday) of a `YYYY-MM-DD` string, in local calendar terms. */
export function weekdayOf(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

export type DayState = 'done' | 'missed' | 'none';

/** Dot state in the 7-day strip: finished, a counted day that was not finished, or nothing. */
export function dayState(d: { allDone: boolean; counted: number }): DayState {
  if (d.allDone) return 'done';
  return d.counted === 0 ? 'none' : 'missed';
}

export type Tally = { done: number; counted: number };

/**
 * True when the group has just become fully done (it was not a moment ago), so the screen
 * celebrates once and not on every re-render or when the screen first loads already finished.
 */
export function justCompleted(previous: Tally | null, next: Tally | null): boolean {
  if (!previous || !next) return false;
  const was = previous.counted > 0 && previous.done === previous.counted;
  const is = next.counted > 0 && next.done === next.counted;
  return !was && is;
}

export type HeroPalette = {
  /** Fill behind the title. */
  background: string;
  /** Title and numbers. */
  foreground: string;
  /** Captions; a bit softer than the foreground. */
  muted: string;
  /** Translucent pill/track on the hero. */
  overlay: string;
};

/**
 * Colors for the header block. A chosen color or a photo (always white text on a dark scrim)
 * wins; with nothing chosen the hero uses the brand primary from the theme.
 */
export function heroPalette(
  background: SpaceBackground,
  theme: { primary: string; onPrimary: string },
): HeroPalette {
  const light = (fg: string) => fg.toUpperCase() === '#FFFFFF';
  if (background.kind === 'color') {
    const fg = background.text;
    return {
      background: background.color,
      foreground: fg,
      muted: light(fg) ? 'rgba(255,255,255,0.8)' : 'rgba(0,0,0,0.7)',
      overlay: light(fg) ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.08)',
    };
  }
  if (background.kind === 'photo') {
    // Shown behind the photo until its signed link arrives.
    return {
      background: '#1B2421',
      foreground: '#FFFFFF',
      muted: 'rgba(255,255,255,0.8)',
      overlay: 'rgba(255,255,255,0.18)',
    };
  }
  return {
    background: theme.primary,
    foreground: theme.onPrimary,
    muted: theme.onPrimary,
    overlay: 'rgba(255,255,255,0.18)',
  };
}
