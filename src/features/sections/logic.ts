/** Pure rules for sections (F18): validation, ordering and the delete decision. No I/O here. */

import { t } from '@/i18n';

export const SECTION_TITLE_MAX = 60;

/**
 * The database flags a space's default section (`is_default`) and stores the Arabic word «عام»
 * in its title only as a fallback. Showing it by meaning means English users see "General".
 * Renaming it clears the flag, so it then shows what the user typed.
 */
export const DEFAULT_SECTION_TITLE = 'عام';
export type LabelledSection = { title: string; is_default?: boolean };
export function sectionLabel(
  section: LabelledSection,
  translate: (key: 'sections.default') => string = t,
): string {
  // Rows from before the flag existed have no `is_default`: fall back to the stored word.
  const isDefault = section.is_default ?? section.title === DEFAULT_SECTION_TITLE;
  return isDefault ? translate('sections.default') : section.title;
}

export type SectionLike = { id: string; position: number };
export type OrderedHabit = { id: string; position: number; created_at: string };

/** Returns an error for a bad title, or null when it's fine. Mirrors the DB check (1..60 after trim). */
export function validateSectionTitle(title: string): string | null {
  const trimmed = title.trim();
  if (trimmed.length === 0) return t('sections.val.required');
  if (trimmed.length > SECTION_TITLE_MAX)
    return t('sections.val.tooLong', { max: SECTION_TITLE_MAX });
  return null;
}

/**
 * Sections by position, ties broken by id. Two members acting at once can produce equal
 * positions (there is no unique constraint), so every client must break ties the same way.
 */
export function compareSections(a: SectionLike, b: SectionLike): number {
  return a.position - b.position || a.id.localeCompare(b.id);
}

/** Habits by position, ties (same-time inserts) broken by creation time, then id. */
export function compareHabits(a: OrderedHabit, b: OrderedHabit): number {
  return (
    a.position - b.position || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)
  );
}

/** Position for a new item placed after all existing ones. */
export function nextPosition(items: { position: number }[]): number {
  return items.reduce((max, item) => Math.max(max, item.position), -1) + 1;
}

/**
 * Moves one section a step up (-1) or down (+1) and returns the renumbered 0..n-1 list.
 * Returns null when the move is impossible (already at the edge, or unknown id).
 */
export function moveSection<T extends SectionLike>(
  sections: T[],
  id: string,
  direction: -1 | 1,
): T[] | null {
  const sorted = [...sections].sort(compareSections);
  const from = sorted.findIndex((s) => s.id === id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= sorted.length) return null;
  [sorted[from], sorted[to]] = [sorted[to], sorted[from]];
  return sorted.map((s, index) => ({ ...s, position: index }));
}

/** Only the sections whose position actually changed, so we send as few updates as possible. */
export function changedPositions<T extends SectionLike>(before: T[], after: T[]): T[] {
  const old = new Map(before.map((s) => [s.id, s.position]));
  return after.filter((s) => old.get(s.id) !== s.position);
}

/** A space always keeps at least one section, because every habit must sit in one. */
export function canDeleteSection(sectionCount: number): boolean {
  return sectionCount > 1;
}

/** Sections a deleted section's habits can move to: everything except itself, in order. */
export function moveTargets<T extends SectionLike>(sections: T[], deletedId: string): T[] {
  return sections.filter((s) => s.id !== deletedId).sort(compareSections);
}

/**
 * Positions for habits arriving in a new section: they keep their relative order and go
 * after what is already there.
 */
export function appendPositions(
  incoming: OrderedHabit[],
  existing: { position: number }[],
): { id: string; position: number }[] {
  const start = nextPosition(existing);
  return [...incoming]
    .sort(compareHabits)
    .map((h, index) => ({ id: h.id, position: start + index }));
}

/** Message (in the app language) for a failed sections call (codes from docs/DATABASE.md). */
export function sectionErrorMessage(error: { code?: string; message?: string }): string {
  const code = error.code ?? '';
  const message = (error.message ?? '').toLowerCase();
  if (code === '42501' || message.includes('row-level security')) {
    return t('sections.err.forbidden');
  }
  if (code === '23514') return t('sections.err.invalidName');
  if (code === '23503') return t('sections.err.newHabits');
  if (message.includes('network') || message.includes('fetch')) {
    return t('error.network');
  }
  return t('error.generic');
}
