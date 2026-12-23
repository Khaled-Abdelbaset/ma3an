import { supabase } from '@/lib/supabase';

import type { PingKind } from '@/features/notifications/channels';

export type PingUsage = { used: number; limit: number };

/**
 * Sends through `send_ping()`, which checks membership and the limits. Returns the database's
 * error code, or null when sent. The same `clientId` again does not ping twice.
 */
export async function sendPing(input: {
  spaceId: string;
  clientId: string;
  kind: PingKind;
  /** The member to remind; a partner ping needs none. */
  target?: string;
}): Promise<string | null> {
  try {
    const { error } = await supabase.rpc('send_ping', {
      p_space: input.spaceId,
      p_client_id: input.clientId,
      p_kind: input.kind,
      p_target: input.target,
    });
    return error ? error.message : null;
  } catch (e) {
    return (e as Error).message;
  }
}

/** How many pings I sent in the last 24 hours, and the limit. */
export async function loadPingUsage(): Promise<
  { data: PingUsage; error: null } | { data: null; error: string }
> {
  try {
    const { data, error } = await supabase.rpc('ping_usage');
    return error ? { data: null, error: error.message } : { data: data as PingUsage, error: null };
  } catch (e) {
    return { data: null, error: (e as Error).message };
  }
}
