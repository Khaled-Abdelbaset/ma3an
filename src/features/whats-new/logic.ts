import { GROUPS, type Release, type ReleaseGroup, type ReleaseNote } from '@/i18n/whats-new';

export const SEEN_KEY = 'ma3an.whatsNew.seen';

/** The last release that kept no record of what had been seen. */
const LAST_UNTRACKED = 10;

/**
 * Whether the app had been used on this phone before this start, judged by what it had stored:
 * its own `ma3an.*` keys, or the signed-in session (`sb-*`, written by Supabase). Both exist in
 * version 10, and a fresh install has neither (`allowBackup` is off, so Android restores none).
 */
export function isExistingInstall(keys: readonly string[]): boolean {
  return keys.some((key) => key.startsWith('ma3an.') || key.startsWith('sb-'));
}

export type Section = { group: ReleaseGroup; notes: ReleaseNote[] };

export type Decision =
  /** A fresh install: nothing is new to them. Remember this release without saying a word. */
  | { kind: 'remember' }
  /** An update with something to tell. Remembered once they close it. */
  | { kind: 'show'; sections: Section[] }
  | { kind: 'nothing' };

/**
 * What to do at this start. `keys` are the storage keys as they were before this run wrote any,
 * `seen` the stored value of `SEEN_KEY`.
 */
export function decide(
  releases: Record<number, Release>,
  keys: readonly string[],
  seen: string | null,
): Decision {
  const current = currentRelease(releases);
  const stored = Number(seen);
  const known = seen !== null && Number.isInteger(stored);
  if (!known && !isExistingInstall(keys)) return { kind: 'remember' };

  // Never older than the pop-up itself: the releases before it are for the updates page.
  const after = known ? Math.max(stored, LAST_UNTRACKED) : LAST_UNTRACKED;
  const unseen = Object.keys(releases)
    .map(Number)
    .filter((release) => release > after && release <= current)
    .sort((a, b) => b - a);
  const sections = sectionsOf(unseen.map((release) => releases[release]));
  return sections.length > 0 ? { kind: 'show', sections } : { kind: 'nothing' };
}

/** The groups in their order, each newest first; an empty one is left out. */
function sectionsOf(newestFirst: readonly Release[]): Section[] {
  return GROUPS.map((group) => ({
    group,
    notes: newestFirst.flatMap((release) => release[group]),
  })).filter((section) => section.notes.length > 0);
}

export type HistoryEntry = { version: number; date?: string; sections: Section[] };

/** Every release, newest first, for the updates page. */
export function history(releases: Record<number, Release>): HistoryEntry[] {
  return Object.keys(releases)
    .map(Number)
    .sort((a, b) => b - a)
    .map((version) => ({
      version,
      date: releases[version].date,
      sections: sectionsOf([releases[version]]),
    }));
}

export function currentRelease(releases: Record<number, unknown>): number {
  return Math.max(...Object.keys(releases).map(Number));
}
