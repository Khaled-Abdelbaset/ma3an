import { supabase } from '@/lib/supabase';

import type { Unread } from './logic';
import { parseUnread } from './logic';

/** What of my partner's I have not opened yet, through `room_unread()`. */
export async function loadUnread(spaceId: string): Promise<Unread> {
  const { data, error } = await supabase.rpc('room_unread', { p_space: spaceId });
  if (error) throw new Error(error.message);
  return parseUnread(data);
}
