/** MA3-262: pure helpers for the grouped home (order, collapsing, status line, greeting). */

import type { SpaceSummary, SpaceType } from './types';

/** Home order: the two of us first, then circles, then just me. */
export const HOME_GROUP_ORDER: readonly SpaceType[] = ['couple', 'group', 'personal'];

/** More personal spaces than this fold away on their own (brief 4.1). */
export const PERSONAL_AUTO_COLLAPSE_OVER = 3;

export type HomeGroup = { type: SpaceType; spaces: SpaceSummary[] };

/**
 * Spaces split by type in home order. A type with no space is left out. Inside a group the
 * order the server gave is kept (a stable sort), so rows do not jump around on a live update.
 */
export function groupSpaces(spaces: readonly SpaceSummary[]): HomeGroup[] {
  return HOME_GROUP_ORDER.map((type) => ({
    type,
    spaces: spaces.filter((s) => s.type === type),
  })).filter((group) => group.spaces.length > 0);
}

/** What the person chose per type: true folded, false open. Missing means "not chosen". */
export type CollapsedChoices = Partial<Record<SpaceType, boolean>>;

/** Folded or open: the saved choice wins; otherwise only a long personal list starts folded. */
export function isGroupCollapsed(type: SpaceType, count: number, saved: CollapsedChoices): boolean {
  const chosen = saved[type];
  if (typeof chosen === 'boolean') return chosen;
  return type === 'personal' && count > PERSONAL_AUTO_COLLAPSE_OVER;
}

/** Reads stored JSON back into choices; anything unexpected becomes "nothing chosen". */
export function parseCollapsedChoices(raw: string | null): CollapsedChoices {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return {};
    const out: CollapsedChoices = {};
    for (const type of HOME_GROUP_ORDER) {
      const entry = (value as Record<string, unknown>)[type];
      if (typeof entry === 'boolean') out[type] = entry;
    }
    return out;
  } catch {
    return {};
  }
}

/** Done and total across the spaces, and the best streak: the one quiet line under the greeting. */
export function homeSummary(spaces: readonly SpaceSummary[]): {
  done: number;
  total: number;
  bestStreak: number;
} {
  let done = 0;
  let total = 0;
  let bestStreak = 0;
  for (const s of spaces) {
    done += s.progress.done;
    total += s.progress.total;
    bestStreak = Math.max(bestStreak, s.streak);
  }
  return { done, total, bestStreak };
}

/** Morning until noon, evening after (the brief names only these two). */
export function dayPart(hour: number): 'morning' | 'evening' {
  return hour >= 5 && hour < 12 ? 'morning' : 'evening';
}

export type SpaceStatus = 'waiting' | 'empty' | 'allDone' | 'progress';

/**
 * What a row says under the title. A couple that is still one person waits for the partner;
 * otherwise no habits yet, everything done, or "x of y today".
 */
export function spaceStatus(space: SpaceSummary): SpaceStatus {
  if (space.type === 'couple' && space.memberCount < 2) return 'waiting';
  const { done, total } = space.progress;
  if (total === 0) return 'empty';
  return done >= total ? 'allDone' : 'progress';
}

/** The first word of a name, for "you and Sara". Empty when there is no name. */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? '';
}

/** The other person of a couple space, or undefined while waiting. */
export function partnerOf(
  space: SpaceSummary,
  myId: string | undefined,
): SpaceSummary['members'][number] | undefined {
  return space.members.find((m) => m.userId !== myId);
}

/**
 * How the partner is doing today, for the couple tile: their name (MY private nickname first,
 * then their first name) and whether they finished everything due today. Null while waiting
 * for a partner or when there is nothing to do yet.
 */
export function partnerToday(
  space: SpaceSummary,
  myId: string | undefined,
): { name: string; done: boolean } | null {
  const partner = partnerOf(space, myId);
  const total = space.progress.total;
  if (!partner || total === 0) return null;
  return {
    name: partner.nickname || firstName(partner.name),
    done: partner.doneToday >= total,
  };
}
