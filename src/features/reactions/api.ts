import { roomErrorMessage } from '@/features/room/errors';
import { openRoomRow, roomWriter } from '@/features/room/sealed/room-seal';
import { currentUserId } from '@/features/room/sealed/sealing';
import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';

import { isSingleEmoji } from './emoji';
import type { Reaction, Target } from './logic';

/** The AAD row of a reaction: one per person and target. */
export const reactionRowId = (type: string, target: string, userId: string) =>
  `${type}:${target}:${userId}`;

export type Result<T> = { data: T; error: null } | { data: null; error: string };

function fail(e: unknown): { data: null; error: string } {
  const error = e as { message?: string };
  return {
    data: null,
    // The Room's own text for this one speaks of messages.
    error: /rate_limited/.test(error?.message ?? '')
      ? t('reaction.rateLimited')
      : roomErrorMessage(error, 'reaction.failed'),
  };
}

/**
 * The newest reactions of one Room. RLS limits them to my own, from when I joined. `known` are
 * rows already opened: one whose sealed value is the same is not opened again.
 */
export async function loadReactions(
  spaceId: string,
  known: Reaction[] = [],
): Promise<Result<Reaction[]>> {
  try {
    const opened = new Map(known.flatMap((r) => (r.sealed ? [[r.id, r] as const] : [])));
    const { data, error } = await supabase
      .from('reactions')
      .select('*')
      .eq('space_id', spaceId)
      .or('emoji.not.is.null,sealed.not.is.null')
      .order('updated_at', { ascending: false })
      .limit(500);
    if (error) return fail(error);
    const open = await Promise.all(
      data.map(async (row) => {
        if (!row.sealed) return row;
        const had = opened.get(row.id);
        if (had?.sealed === row.sealed) return { ...row, emoji: had.emoji };
        const id = reactionRowId(row.target_type, row.target_id, row.user_id);
        const value = await openRoomRow<{ emoji: string }>(spaceId, 'reactions', id, row);
        // The database could not check this one.
        return isSingleEmoji(value?.emoji) ? { ...row, emoji: value.emoji } : null;
      }),
    );
    return { data: open.filter((row) => row !== null), error: null };
  } catch (e) {
    return fail(e);
  }
}

/** Adds or changes my reaction, or removes it when `emoji` is null. */
export async function saveReaction(
  spaceId: string,
  target: Target,
  emoji: string | null,
): Promise<Result<true>> {
  try {
    const writer = await roomWriter(spaceId, 'reactions');
    if (writer.mode === 'locked') return { data: null, error: t('keys.roomLocked') };
    if (writer.mode === 'sealed') {
      const userId = await currentUserId();
      const id = reactionRowId(target.type, target.id, userId);
      const { error } = await supabase.rpc('set_reaction_sealed', {
        p_space: spaceId,
        p_target_type: target.type,
        p_target: target.id,
        ...(emoji === null ? {} : { p_sealed: writer.seal(id, { emoji }), p_epoch: writer.epoch }),
      });
      return error ? fail(error) : { data: true, error: null };
    }
    const { error } = await supabase.rpc('set_reaction', {
      p_space: spaceId,
      p_target_type: target.type,
      p_target: target.id,
      ...(emoji === null ? {} : { p_emoji: emoji }),
    });
    return error ? fail(error) : { data: true, error: null };
  } catch (e) {
    return fail(e);
  }
}
