import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';
import type { Tables } from '@/types/database';

import {
  appendPositions,
  canDeleteSection,
  changedPositions,
  compareSections,
  moveSection,
  nextPosition,
  sectionErrorMessage,
  validateSectionTitle,
} from './logic';

export type Section = Tables<'sections'>;
export type Result<T> = { data: T; error: null } | { data: null; error: string };
export type DeleteMode = { type: 'delete-habits' } | { type: 'move'; targetId: string };

const fail = (error: { code?: string; message?: string }) => ({
  data: null,
  error: sectionErrorMessage(error),
});

export async function listSections(spaceId: string): Promise<Result<Section[]>> {
  const { data, error } = await supabase.from('sections').select('*').eq('space_id', spaceId);
  return error ? fail(error) : { data: [...data].sort(compareSections), error: null };
}

/** Adds a section at the end. RLS lets any member insert. */
export async function addSection(spaceId: string, title: string): Promise<Result<Section>> {
  const invalid = validateSectionTitle(title);
  if (invalid) return { data: null, error: invalid };
  const current = await listSections(spaceId);
  if (current.error !== null) return current;
  const { data, error } = await supabase
    .from('sections')
    .insert({ space_id: spaceId, title: title.trim(), position: nextPosition(current.data) })
    .select()
    .single();
  return error ? fail(error) : { data, error: null };
}

export async function renameSection(sectionId: string, title: string): Promise<Result<Section>> {
  const invalid = validateSectionTitle(title);
  if (invalid) return { data: null, error: invalid };
  const { data, error } = await supabase
    .from('sections')
    .update({ title: title.trim() })
    .eq('id', sectionId)
    .select()
    .maybeSingle();
  if (error) return fail(error);
  // RLS hides rows the caller can't see, so zero rows means gone (or not a member).
  if (!data) return { data: null, error: t('sections.err.gone') };
  return { data, error: null };
}

/** Moves a section one step and rewrites 0..n-1, which also repairs duplicate positions. */
export async function reorderSection(
  sections: Section[],
  sectionId: string,
  direction: -1 | 1,
): Promise<Result<Section[]>> {
  const moved = moveSection(sections, sectionId, direction);
  if (!moved) return { data: sections, error: null };
  const results = await Promise.all(
    changedPositions(sections, moved).map((s) =>
      supabase.from('sections').update({ position: s.position }).eq('id', s.id),
    ),
  );
  const failed = results.find((r) => r.error);
  return failed?.error ? fail(failed.error) : { data: moved, error: null };
}

/**
 * Deletes a section. `habits.section_id` has no cascade, so the database refuses to delete a
 * section that still has habits: we first move them to another section or delete them (F18).
 * The steps are separate calls; if one fails the section stays and the user can retry.
 */
export async function deleteSection(
  sections: Section[],
  sectionId: string,
  mode: DeleteMode,
): Promise<{ error: string | null }> {
  if (!canDeleteSection(sections.length)) {
    return { error: t('sections.err.onlyOne') };
  }
  if (mode.type === 'move') {
    if (mode.targetId === sectionId || !sections.some((s) => s.id === mode.targetId)) {
      return { error: t('sections.err.pickTarget') };
    }
    const [incoming, existing] = await Promise.all([
      supabase.from('habits').select('id, position, created_at').eq('section_id', sectionId),
      supabase.from('habits').select('position').eq('section_id', mode.targetId),
    ]);
    if (incoming.error) return { error: sectionErrorMessage(incoming.error) };
    if (existing.error) return { error: sectionErrorMessage(existing.error) };
    const moves = await Promise.all(
      appendPositions(incoming.data, existing.data).map((m) =>
        supabase
          .from('habits')
          .update({ section_id: mode.targetId, position: m.position })
          .eq('id', m.id),
      ),
    );
    const failed = moves.find((r) => r.error);
    if (failed?.error) return { error: sectionErrorMessage(failed.error) };
  } else {
    const { error } = await supabase.from('habits').delete().eq('section_id', sectionId);
    if (error) return { error: sectionErrorMessage(error) };
  }
  const { data, error } = await supabase.from('sections').delete().eq('id', sectionId).select('id');
  if (error) return { error: sectionErrorMessage(error) };
  if (!data || data.length === 0) return { error: t('sections.err.gone') };
  return { error: null };
}

/** How many habits a section holds, for the delete confirmation. */
export async function countHabits(sectionId: string): Promise<Result<number>> {
  const { count, error } = await supabase
    .from('habits')
    .select('id', { count: 'exact', head: true })
    .eq('section_id', sectionId);
  return error ? fail(error) : { data: count ?? 0, error: null };
}
