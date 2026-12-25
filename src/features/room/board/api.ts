import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';

import type { Result } from '../api';
import { openRoomRow, roomWriter } from '../sealed/room-seal';
import { boardErrorMessage } from './errors';
import type { StrokeRow, StrokeTool } from './logic';

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: boardErrorMessage(e as { message?: string }) };
}

const COLUMNS =
  'id, author_id, color, rgb, tool, size, points, created_at, erased_at, sealed, epoch';

type StoredStroke = StrokeRow & { sealed?: string | null; epoch?: number | null };
type StrokeValue = Pick<StrokeRow, 'color' | 'rgb' | 'tool' | 'size' | 'points'>;

/** Null for a stroke this phone cannot open yet: it is left out, not drawn empty. */
async function opened(spaceId: string, row: StoredStroke): Promise<StrokeRow | null> {
  const { sealed, epoch, ...plain } = row;
  if (!sealed || plain.erased_at) return plain;
  const value = await openRoomRow<StrokeValue>(spaceId, 'board_strokes', row.id, { sealed, epoch });
  return value ? { ...plain, ...value } : null;
}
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
      rows.push(...(data as StrokeRow[]));
      if (data.length < PAGE) break;
    }
    const open = await Promise.all(rows.map((row) => opened(spaceId, row)));
    return { data: open.filter((row) => row !== null), error: null };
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
  // A stroke saved late keeps its place under what was drawn after it.
  const age = () => Math.max(0, Math.min(86_400_000, Date.now() - Date.parse(stroke.createdAt)));
  try {
    const writer = await roomWriter(spaceId, 'board_strokes');
    if (writer.mode === 'locked') return { data: null, error: t('keys.roomLocked') };
    if (writer.mode === 'sealed') {
      const value: StrokeValue = {
        color: stroke.color,
        rgb: stroke.rgb,
        tool: stroke.tool,
        size: stroke.size,
        points: stroke.points,
      };
      const { data, error } = await supabase.rpc('draw_stroke_sealed', {
        p_space: spaceId,
        p_id: stroke.id,
        p_sealed: writer.seal(stroke.id, value),
        p_epoch: writer.epoch,
        p_age_ms: age(),
      });
      if (error) return fail(error);
      const row = await opened(spaceId, data as StoredStroke);
      return row ? { data: row, error: null } : fail({});
    }
    const { data, error } = await supabase.rpc('draw_stroke', {
      p_space: spaceId,
      p_id: stroke.id,
      p_color: stroke.color,
      p_points: stroke.points,
      p_tool: stroke.tool,
      ...(stroke.size === null ? {} : { p_size: stroke.size }),
      ...(stroke.rgb === null ? {} : { p_rgb: stroke.rgb }),
      p_age_ms: age(),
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
  // In the order they arrived, though opening takes a moment: an erase must not be overtaken.
  let queue: Promise<unknown> = Promise.resolve();
  const receive = (row: StoredStroke) => {
    queue = queue
      .then(async () => {
        const open = await opened(spaceId, row);
        if (open) handlers.onStroke(open);
      })
      .catch(() => undefined);
  };
  const channel = supabase
    .channel(`board-${spaceId}-${++subscriptionCount}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'board_strokes', filter },
      (payload) => receive(payload.new as StoredStroke),
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'board_strokes', filter },
      (payload) => receive(payload.new as StoredStroke),
    );
  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') handlers.onSubscribed();
  });
  return () => {
    void supabase.removeChannel(channel);
  };
}
