import { supabase } from '@/lib/supabase';

import type { Result } from '../api';
import { boardErrorMessage } from './errors';
import type { StrokeRow, StrokeTool } from './logic';

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: boardErrorMessage(e as { message?: string }) };
}

const COLUMNS = 'id, author_id, color, rgb, tool, size, points, created_at, erased_at';
const PAGE = 1000;

/** Every stroke on my board that is not erased, oldest first; the database holds at most 2000. */
export async function loadStrokes(spaceId: string): Promise<Result<StrokeRow[]>> {
  try {
    const rows: StrokeRow[] = [];
    for (;;) {
      let query = supabase
        .from('board_strokes')
        .select(COLUMNS)
        .eq('space_id', spaceId)
        .is('erased_at', null)
        .order('created_at')
        .order('id')
        .limit(PAGE);
      // After the last row read, not by position: an erase meanwhile must not skip a stroke.
      const last = rows[rows.length - 1];
      if (last) {
        query = query.or(
          `created_at.gt.${last.created_at},and(created_at.eq.${last.created_at},id.gt.${last.id})`,
        );
      }
      const { data, error } = await query;
      if (error) return fail(error);
      rows.push(...data);
      if (data.length < PAGE) return { data: rows, error: null };
    }
  } catch (e) {
    return fail(e);
  }
}

export type NewStroke = {
  id: string;
  tool: StrokeTool;
  size: number | null;
  color: number;
  rgb: number | null;
  points: number[];
  createdAt: string;
};

/** Saves one stroke through `draw_stroke()`. The same id again returns the first one. */
export async function drawStroke(spaceId: string, stroke: NewStroke): Promise<Result<StrokeRow>> {
  try {
    const { data, error } = await supabase.rpc('draw_stroke', {
      p_space: spaceId,
      p_id: stroke.id,
      p_color: stroke.color,
      p_points: stroke.points,
      p_tool: stroke.tool,
      ...(stroke.size === null ? {} : { p_size: stroke.size }),
      ...(stroke.rgb === null ? {} : { p_rgb: stroke.rgb }),
      // A stroke saved late keeps its place under what was drawn after it.
      p_age_ms: Math.max(0, Math.min(86_400_000, Date.now() - Date.parse(stroke.createdAt))),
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
