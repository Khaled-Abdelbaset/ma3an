import { roomErrorMessage } from '@/features/room/errors';
import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';

import type { Reaction, Target } from './logic';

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

/** The newest reactions of one Room. RLS limits them to my own, from when I joined. */
export async function loadReactions(spaceId: string): Promise<Result<Reaction[]>> {
  try {
    const { data, error } = await supabase
      .from('reactions')
      .select('*')
      .eq('space_id', spaceId)
      .not('emoji', 'is', null)
      .order('updated_at', { ascending: false })
      .limit(500);
    return error ? fail(error) : { data, error: null };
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
