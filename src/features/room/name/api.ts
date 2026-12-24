import { supabase } from '@/lib/supabase';

/** Names the Room for both, through `set_room_name()`; empty goes back to our two names. */
export async function saveRoomName(spaceId: string, name: string): Promise<boolean> {
  try {
    const { error } = await supabase.rpc('set_room_name', { p_space: spaceId, p_name: name });
    return !error;
  } catch {
    return false;
  }
}
