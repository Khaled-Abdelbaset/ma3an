import { supabase } from '@/lib/supabase';

import type { Result } from '../api';
import { boardErrorMessage } from './errors';
import type { StrokeRow } from './logic';

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: boardErrorMessage(e as { message?: string }) };
}

/** Every stroke on my board that is not erased; the database holds at most 1000. */
export async function loadStrokes(spaceId: string): Promise<Result<StrokeRow[]>> {
  try {
    const { data, error } = await supabase
      .from('board_strokes')
      .select('id, author_id, color, points, created_at, erased_at')
      .eq('space_id', spaceId)
      .is('erased_at', null)
      .order('created_at')
      .order('id')
      .limit(1000);
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** Saves one stroke through `draw_stroke()`. The same id again returns the first one. */
export async function drawStroke(
  spaceId: string,
  stroke: { id: string; color: number; points: number[] },
): Promise<Result<StrokeRow>> {
  try {
    const { data, error } = await supabase.rpc('draw_stroke', {
      p_space: spaceId,
      p_id: stroke.id,
      p_color: stroke.color,
      p_points: stroke.points,
    });
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** Erases strokes of either partner. Ids the server does not know are skipped. */
export async function eraseStrokes(spaceId: string, ids: string[]): Promise<Result<StrokeRow[]>> {
  try {
    const { data, error } = await supabase.rpc('erase_strokes', {
      p_space: spaceId,
      p_ids: ids,
    });
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

// Every subscription needs its own topic (see ../api.ts).
let subscriptionCount = 0;

/**
 * New and erased strokes of one board. `onSubscribed` runs on the first connection and on every
 * reconnection: Realtime does not replay what was missed.
 */
export function subscribeToBoard(
  spaceId: string,
  handlers: { onStroke: (row: StrokeRow) => void; onSubscribed: () => void },
): () => void {
  const filter = `space_id=eq.${spaceId}`;
  const channel = supabase
    .channel(`board-${spaceId}-${++subscriptionCount}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'board_strokes', filter },
      (payload) => handlers.onStroke(payload.new as StrokeRow),
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'board_strokes', filter },
      (payload) => handlers.onStroke(payload.new as StrokeRow),
    );
  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') handlers.onSubscribed();
  });
  return () => {
    void supabase.removeChannel(channel);
  };
}
