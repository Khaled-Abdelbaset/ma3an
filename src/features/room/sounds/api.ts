import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

import type { Result } from '../api';
import { mediaLink, uploadMedia } from '../media/api';
import { rememberFile, sealBytes } from '../sealed/files';
import { openValue } from '../sealed/open';
import { currentUserId, retryStale, sealing } from '../sealed/sealing';
import { soundErrorMessage } from './errors';
import { SOUNDS_BUCKET, SOUND_TYPES, soundPath, type SoundTake } from './logic';

export type RoomSound = Database['public']['Tables']['room_sounds']['Row'] & {
  /** Sealed for a key this phone does not have: its file cannot be opened. */
  unreadable?: boolean;
};

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: soundErrorMessage(e as { message?: string }) };
}

/** The sounds both of us can hear, newest first. */
/** A sealed sound's name and file key come with it. */
export async function openSounds(rows: RoomSound[]): Promise<RoomSound[]> {
  if (!rows.some((row) => row.sealed)) return rows;
  const userId = await currentUserId();
  return Promise.all(
    rows.map(async (row) => {
      if (!row.sealed) return row;
      const payload = await openValue(userId, row, {
        table: 'room_sounds',
        spaceId: row.space_id,
        senderId: row.created_by,
        itemId: row.id,
      });
      if (payload?.file) await rememberFile({ userId, spaceId: row.space_id }, payload.file);
      const name = payload?.name ?? t('keys.unreadable');
      return { ...row, sealed: null, name, ...(payload?.file ? {} : { unreadable: true }) };
    }),
  );
}

export async function loadRoomSounds(spaceId: string): Promise<Result<RoomSound[]>> {
  try {
    const { data, error } = await supabase.rpc('list_room_sounds', { p_space: spaceId });
    return error ? fail(error) : { data: await openSounds(data), error: null };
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
    if (error) return fail(error);
    return { data: data ? (await openSounds([data]))[0] : null, error: null };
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
    let bytes = await (await fetch(take.uri)).arrayBuffer();
    const how = await sealing(spaceId);
    if (how.mode === 'refused') return { data: null, error: how.error };
    const sealed =
      how.mode === 'sealed'
        ? sealBytes({ spaceId, fileId: take.id, variant: 'main' }, bytes)
        : null;
    if (sealed) bytes = sealed.bytes;
    const failed = await uploadMedia(
      soundPath(spaceId, take.id, take.format),
      bytes,
      sealed ? 'application/octet-stream' : SOUND_TYPES[take.format],
      () => {},
      SOUNDS_BUCKET,
    );
    if (failed) return { data: null, error: failed };
    const details = {
      p_space: spaceId,
      p_id: take.id,
      p_icon: icon,
      p_format: take.format,
      p_duration_ms: take.durationMs,
    };
    if (!sealed) {
      const { data, error } = await supabase.rpc('add_room_sound', { ...details, p_name: name });
      return error ? fail(error) : { data, error: null };
    }
    let refused: string | null = null;
    const { data, error } = await retryStale(async () => {
      const now = await sealing(spaceId);
      if (now.mode !== 'sealed') {
        refused = now.mode === 'refused' ? now.error : t('error.generic');
        return { data: null, error: null };
      }
      const { sealer } = now;
      return supabase.rpc('add_sealed_room_sound', {
        ...details,
        p_sealed: sealer.seal({ table: 'room_sounds', spaceId, itemId: take.id }, 1, {
          name: name.trim(),
          file: { id: take.id, key: sealed.key, sha256: sealed.sha256, bytes: sealed.size },
        }),
        p_sender_key: sealer.senderKey,
        p_recipient_key: sealer.recipientKey,
      });
    });
    if (refused) return { data: null, error: refused };
    return error || !data ? fail(error) : { data: (await openSounds([data]))[0], error: null };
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
