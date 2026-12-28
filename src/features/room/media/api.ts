import type { SealedFile } from '@/features/crypto/envelope';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

import type { Result } from '../api';
import { openOne } from '../sealed/messages';
import { retryStale, sealing, type Sealer } from '../sealed/sealing';
import type { Message } from '../types';
import { mediaErrorMessage } from './errors';
import { MEDIA_BUCKET } from './logic';

export type RoomMedia = Database['public']['Tables']['room_media']['Row'];
export type StorageUsage = Database['public']['Functions']['room_storage_usage']['Returns'][number];

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: mediaErrorMessage(e as { message?: string }) };
}

/**
 * Uploads one file with progress (0 to 1). supabase-js reports none, so this is the same request
 * it makes, over XMLHttpRequest. A file that is already there is a retry that did arrive.
 */
export async function uploadMedia(
  path: string,
  bytes: ArrayBuffer,
  contentType: 'image/jpeg' | `audio/${string}` | 'application/octet-stream',
  onProgress: (share: number) => void,
  bucket = MEDIA_BUCKET,
  /** Longer for a large file on a slow line. */
  timeoutMs = 60_000,
): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return mediaErrorMessage({ message: 'not_authenticated' });

  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${process.env.EXPO_PUBLIC_SUPABASE_URL}/storage/v1/object/${bucket}/${path}`);
    xhr.setRequestHeader('apikey', process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '');
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('Content-Type', contentType);
    // The path is new for every file and files never change.
    xhr.setRequestHeader('Cache-Control', 'max-age=31536000');
    xhr.timeout = timeoutMs;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      const ok = xhr.status >= 200 && xhr.status < 300;
      if (ok || /exists|duplicate/i.test(xhr.responseText)) return resolve(null);
      resolve(mediaErrorMessage({ message: xhr.responseText }));
    };
    xhr.onerror = xhr.ontimeout = () => resolve(mediaErrorMessage({ message: 'network' }));
    xhr.send(bytes);
  });
}

export async function sendMediaMessage(args: {
  spaceId: string;
  id: string;
  kind: 'photo' | 'voice';
  durationMs?: number;
  width?: number;
  height?: number;
  waveform?: number[];
}): Promise<Result<Message>> {
  try {
    const { data, error } = await supabase.rpc('send_media_message', {
      p_space: args.spaceId,
      p_id: args.id,
      p_kind: args.kind,
      p_duration_ms: args.durationMs,
      p_width: args.width,
      p_height: args.height,
      p_waveform: args.waveform,
    });
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** A photo or voice note whose encrypted files are up, with what opens them inside. */
export async function sendSealedMedia(
  sealer: Sealer,
  args: { spaceId: string; id: string; kind: 'photo' | 'voice'; file: SealedFile },
): Promise<Result<Message>> {
  const { spaceId, id, kind, file } = args;
  try {
    const { data, error } = await supabase.rpc('send_sealed_media', {
      p_space: spaceId,
      p_id: id,
      p_kind: kind,
      p_sealed: sealer.seal({ table: 'messages', spaceId, itemId: id }, 1, { file }),
      p_sender_key: sealer.senderKey,
      p_recipient_key: sealer.recipientKey,
    });
    return error ? fail(error) : { data: await openOne(data), error: null };
  } catch (e) {
    return fail(e);
  }
}

export async function sendSoundMessage(
  spaceId: string,
  clientId: string,
  sound: string,
): Promise<Result<Message>> {
  try {
    let refused: string | null = null;
    const { data, error } = await retryStale(async () => {
      const how = await sealing(spaceId);
      if (how.mode === 'refused') {
        refused = how.error;
        return { data: null, error: null };
      }
      if (how.mode === 'plain') {
        return supabase.rpc('send_sound', {
          p_space: spaceId,
          p_client_id: clientId,
          p_sound: sound,
        });
      }
      const { sealer } = how;
      return supabase.rpc('send_sealed', {
        p_space: spaceId,
        p_client_id: clientId,
        p_kind: 'sound',
        p_sealed: sealer.seal({ table: 'messages', spaceId, itemId: clientId }, 1, { sound }),
        p_sender_key: sealer.senderKey,
        p_recipient_key: sealer.recipientKey,
      });
    });
    if (refused) return { data: null, error: refused };
    return error || !data ? fail(error) : { data: await openOne(data), error: null };
  } catch (e) {
    return fail(e);
  }
}

/** The details of one photo or voice note, or null when it was cleared or unsent. */
export async function loadMedia(id: string): Promise<Result<RoomMedia | null>> {
  try {
    const { data, error } = await supabase
      .from('room_media')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

/**
 * MA3-322 (V7-9): my partner's voice note started playing here. The server keeps only the first
 * time, and only while I share read receipts. A failure is not shown: the next play asks again.
 */
export async function markVoicePlayed(id: string): Promise<void> {
  try {
    await supabase.rpc('mark_voice_played', { p_media: id });
  } catch {
    // Offline.
  }
}

/** When my partner first played my voice note; null when not (or not shared). */
export async function loadPlayedAt(id: string): Promise<Result<string | null>> {
  try {
    const { data, error } = await supabase
      .from('room_media')
      .select('played_at')
      .eq('id', id)
      .maybeSingle();
    return error ? fail(error) : { data: data?.played_at ?? null, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** A link to a private file, good for an hour. */
export async function mediaLink(path: string, bucket = MEDIA_BUCKET): Promise<Result<string>> {
  try {
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 3600);
    return error ? fail(error) : { data: data.signedUrl, error: null };
  } catch (e) {
    return fail(e);
  }
}

export async function loadStorageUsage(spaceId: string): Promise<Result<StorageUsage>> {
  try {
    const { data, error } = await supabase.rpc('room_storage_usage', { p_space: spaceId });
    if (error) return fail(error);
    return data[0] ? { data: data[0], error: null } : fail(null);
  } catch (e) {
    return fail(e);
  }
}

/** Removes voice notes older than 30 days; returns how many. */
export async function cleanOldVoiceNotes(spaceId: string): Promise<Result<number>> {
  try {
    const { data, error } = await supabase.rpc('clean_old_voice_notes', { p_space: spaceId });
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}
