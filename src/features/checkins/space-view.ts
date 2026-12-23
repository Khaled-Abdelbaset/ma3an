import { habitCountsToday, type ScheduleLike } from '@/features/habits/schedule';
import type { SpaceBackground } from '@/features/spaces/appearance';
import type { SpaceType } from '@/features/spaces/types';
import type { ThemeColors } from '@/constants/theme';

import type { MemberStatus } from './people';
import { heroPalette, type HeroPalette } from './today-view';
import { memberCountsOn, type FinishRow } from './together';
import type { HabitRow, MemberRow } from './types';

/** Pure view rules of the redesigned space screen (R12). No I/O, no React. */

type MemberLike = Pick<MemberRow, 'user_id' | 'joined_at'>;
type HabitLike = Pick<HabitRow, 'id' | 'title' | 'created_at'> & ScheduleLike;

/** Everyone but me, in join order (the order the members come in). */
export function otherMembers<T extends { user_id: string }>(
  members: T[],
  myId: string | undefined,
) {
  return members.filter((m) => m.user_id !== myId);
}

/** The habits of the space that are not due on `day`: reachable from the "resting" list. */
export function restingHabits<T extends { id: string }>(all: T[], due: T[]): T[] {
  const dueIds = new Set(due.map((h) => h.id));
  return all.filter((h) => !dueIds.has(h.id));
}

/** Newest finish first, then members who have not finished (the detail sheet, brief 4.3). */
export function sortByFinish(statuses: MemberStatus[]): MemberStatus[] {
  const finished = statuses
    .filter((s) => s.completedAt)
    .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
  return [...finished, ...statuses.filter((s) => !s.completedAt)];
}

export type DayItem = {
  habit: HabitLike;
  /** Each member who counts that day, with whether they finished the habit. */
  members: { userId: string; finished: boolean }[];
  /** Every counted member finished it. */
  together: boolean;
};

export type DayBreakdown = {
  day: string;
  /** Habits that count on the day; same rule as the strip's `counted`. */
  counted: number;
  /** Counted habits every counted member finished. */
  done: number;
  /** Counted habits not finished by everyone: `counted - done`, as the strip says. */
  missed: number;
  /** Habits that slipped by first, then the finished ones; input order inside each group. */
  items: DayItem[];
};

/**
 * Who finished what on a past day (the read-only missed-days sheet). It applies exactly the
 * rules of `summarizeDay` (mid-day rule, repeat days, members counted from the day after they
 * joined), so the number of slipped habits matches the 7-day strip.
 */
export function dayBreakdown<H extends HabitLike>(
  day: string,
  habits: H[],
  members: MemberLike[],
  finishes: FinishRow[],
): DayBreakdown {
  const counted = members.filter((m) => memberCountsOn(m.joined_at, day));
  const items: DayItem[] = [];
  if (counted.length > 0) {
    for (const habit of habits) {
      if (!habitCountsToday(habit, day)) continue;
      const finishedBy = new Set(
        finishes
          .filter((c) => c.habit_id === habit.id && c.day === day && c.completed_at !== null)
          .map((c) => c.user_id),
      );
      const row = counted.map((m) => ({ userId: m.user_id, finished: finishedBy.has(m.user_id) }));
      items.push({ habit, members: row, together: row.every((r) => r.finished) });
    }
  }
  const missed = items.filter((i) => !i.together);
  const finished = items.filter((i) => i.together);
  return {
    day,
    counted: items.length,
    done: finished.length,
    missed: missed.length,
    items: [...missed, ...finished],
  };
}

/** Who slipped on one habit: me, and the others by user id (never shown as a ranking). */
export function missedBy(
  item: DayItem,
  myId: string | undefined,
): { me: boolean; others: string[] } {
  const slipped = item.members.filter((m) => !m.finished);
  return {
    me: slipped.some((m) => m.userId === myId),
    others: slipped.filter((m) => m.userId !== myId).map((m) => m.userId),
  };
}

export type StripDay = { day: string; allDone: boolean; counted: number; done: number };

/** A past day with counted habits opens the sheet; today (not over) and empty days do not. */
export function isDayOpenable(d: Pick<StripDay, 'day' | 'counted'>, today: string): boolean {
  return d.day < today && d.counted > 0;
}

/** Habits that slipped by on a strip day, from the strip's own numbers. */
export function stripMissedCount(d: Pick<StripDay, 'counted' | 'done'>): number {
  return Math.max(0, d.counted - d.done);
}

/**
 * Colors of the top area. A chosen color or photo wins (same rules as before); with nothing
 * chosen each space type has its own soft tint (couple rose, group gold, personal plain).
 */
export function spaceHeroPalette(
  background: SpaceBackground,
  type: SpaceType,
  theme: ThemeColors,
): HeroPalette {
  if (background.kind !== 'none') return heroPalette(background, theme);
  const tint =
    type === 'couple' ? theme.coupleSoft : type === 'group' ? theme.groupSoft : theme.background;
  return {
    background: tint,
    foreground: theme.text,
    muted: theme.textSecondary,
    overlay: 'rgba(0,0,0,0.06)',
  };
}

/**
 * The default background of a space with no color or photo: a soft tint of its type fading to
 * the page background (couple rose, group gold, personal blue). Null once the people chose
 * something of their own.
 */
export function defaultGradient(
  background: SpaceBackground,
  type: SpaceType,
  theme: ThemeColors,
): readonly [string, string] | null {
  if (background.kind !== 'none') return null;
  const tint =
    type === 'couple' ? theme.coupleSoft : type === 'group' ? theme.groupSoft : theme.personalSoft;
  return [tint, theme.background];
}

/** Joined with a comma that fits the language ("A, B" or "أ، ب"). */
export function joinNames(names: string[], arabic: boolean): string {
  return names.join(arabic ? '، ' : ', ');
}

/**
 * The two lines at the top of the space screen (#47, owner decision on #32): the space's own
 * name always leads, so people know which space they are in; a couple keeps both names under
 * the faces as a softer line. `heading` is null while the name is still loading. A space with
 * no name of its own falls back to the couple's names, and the same text is never shown twice.
 */
export function spaceTopLines(
  type: SpaceType,
  title: string | null,
  coupleNames: string | null,
): { heading: string | null; names: string | null } {
  const couple = type === 'couple' ? coupleNames?.trim() || null : null;
  if (title === null) return { heading: null, names: couple };
  const name = title.trim();
  if (!name) return { heading: couple ?? '', names: null };
  return { heading: name, names: couple && couple !== name ? couple : null };
}
