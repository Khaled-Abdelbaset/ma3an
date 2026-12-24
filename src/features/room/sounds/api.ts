import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

import type { Result } from '../api';
import { mediaLink, uploadMedia } from '../media/api';
import { soundErrorMessage } from './errors';
import { SOUNDS_BUCKET, SOUND_TYPES, soundPath, type SoundTake } from './logic';

export type RoomSound = Database['public']['Tables']['room_sounds']['Row'];

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: soundErrorMessage(e as { message?: string }) };
}

/** The sounds both of us can hear, newest first. */
export async function loadRoomSounds(spaceId: string): Promise<Result<RoomSound[]>> {
  try {
    const { data, error } = await supabase.rpc('list_room_sounds', { p_space: spaceId });
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** One sound of a message, or null when its maker deleted it. */
export async function loadRoomSound(id: string): Promise<Result<RoomSound | null>> {
  try {
    const { data, error } = await supabase
      .from('room_sounds')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** Uploads the file, then saves it for both of us. Safe to repeat with the same take. */
export async function saveRoomSound(
  spaceId: string,
  take: SoundTake,
  name: string,
  icon: string,
): Promise<Result<RoomSound>> {
  try {
    const bytes = await (await fetch(take.uri)).arrayBuffer();
    const failed = await uploadMedia(
      soundPath(spaceId, take.id, take.format),
      bytes,
      SOUND_TYPES[take.format],
      () => {},
      SOUNDS_BUCKET,
    );
    if (failed) return { data: null, error: failed };
    const { data, error } = await supabase.rpc('add_room_sound', {
      p_space: spaceId,
      p_id: take.id,
      p_name: name,
      p_icon: icon,
      p_format: take.format,
      p_duration_ms: take.durationMs,
    });
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

export async function removeRoomSound(id: string): Promise<string | null> {
  try {
    const { error } = await supabase.rpc('remove_room_sound', { p_id: id });
    return error ? soundErrorMessage(error) : null;
  } catch (e) {
    return soundErrorMessage(e as { message?: string });
  }
}

export function soundLink(sound: RoomSound): Promise<Result<string>> {
  return mediaLink(soundPath(sound.space_id, sound.id, sound.format), SOUNDS_BUCKET);
}
