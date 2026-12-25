import { supabase } from '@/lib/supabase';

import { roomWriter } from '../sealed/room-seal';

/** Names the Room for both, through `set_room_name()`; empty goes back to our two names. */
export async function saveRoomName(spaceId: string, name: string): Promise<boolean> {
  try {
    const writer = await roomWriter(spaceId, 'spaces');
    if (writer.mode === 'locked') return false;
    const clean = name.trim();
    const { error } =
      writer.mode === 'sealed'
        ? await supabase.rpc('set_room_name_sealed', {
            p_space: spaceId,
            p_sealed: clean ? writer.seal(spaceId, { name: clean }) : null,
            p_epoch: writer.epoch,
          })
        : await supabase.rpc('set_room_name', { p_space: spaceId, p_name: name });
    return !error;
  } catch {
    return false;
  }
}
