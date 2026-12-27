import type { RealtimeChannel } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

/** The tables whose changes keep the cache fresh. */
export type ChangedTable =
  | 'space_members'
  | 'habits'
  | 'checkins'
  | 'spaces'
  | 'statuses'
  | 'special_dates'
  | 'memories'
  | 'sit_settings'
  | 'sit_cycles'
  | 'sit_promises';

/** One Realtime event, reduced to what the cache bridge needs. */
export type TableChange = {
  table: ChangedTable;
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  /** The row after the change (null for a delete). */
  row: Record<string, unknown> | null;
  /** The row before (a delete carries only its key columns). */
  old: Record<string, unknown> | null;
};

// supabase-js hands back the existing channel for a topic that is still open, and adding
// callbacks to a subscribed channel throws. So every subscription gets its own topic.
let subscriptionCount = 0;

const TABLES: ChangedTable[] = [
  'space_members',
  'habits',
  'checkins',
  'spaces',
  'statuses',
  'special_dates',
  'memories',
  'sit_settings',
  'sit_cycles',
  'sit_promises',
];

/**
 * One channel for the whole signed-in app. Every event is already limited to my spaces by RLS,
 * so nothing is filtered here and every screen shares this one subscription (instead of one
 * channel per screen). `onRejoined` runs when the channel connects again after a drop:
 * Realtime does not replay what was missed, so the caller must refetch.
 */
export function subscribeToAppChanges(
  onChange: (change: TableChange) => void,
  onRejoined: () => void,
): () => void {
  let channel: RealtimeChannel = supabase.channel(`app-changes-${++subscriptionCount}`);
  for (const table of TABLES) {
    channel = channel.on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
      onChange({
        table,
        eventType: payload.eventType,
        row: payload.eventType === 'DELETE' ? null : (payload.new as Record<string, unknown>),
        old: payload.eventType === 'INSERT' ? null : (payload.old as Record<string, unknown>),
      });
    });
  }
  let connectedBefore = false;
  channel.subscribe((status) => {
    if (status !== 'SUBSCRIBED') return;
    if (connectedBefore) onRejoined();
    connectedBefore = true;
  });
  return () => {
    void supabase.removeChannel(channel);
  };
}
