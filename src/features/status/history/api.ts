import { supabase } from '@/lib/supabase';

import { statusErrorMessage } from '../errors';
import { openStatuses } from '../open';
import type { Status } from '../types';

export type Result<T> = { data: T; error: null } | { data: null; error: string };

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: statusErrorMessage(e as { message?: string }) };
}

/** The log of one month, by the senders' local days. RLS limits it to my own Room. */
export async function loadMoodMonth(
  spaceId: string,
  first: string,
  last: string,
): Promise<Result<Status[]>> {
  try {
    const { data, error } = await supabase
      .from('statuses')
      .select('*')
      .eq('space_id', spaceId)
      .gte('day', first)
      .lte('day', last)
      // Newest first, so a month too big for one answer loses its oldest entries.
      .order('created_at', { ascending: false })
      .limit(1000);
    return error ? fail(error) : { data: await openStatuses(data), error: null };
  } catch (e) {
    return fail(e);
  }
}
