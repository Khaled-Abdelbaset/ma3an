import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

import type { Result } from '../api';
import { photoStickerError } from './photo-errors';
import { STICKER_BUCKET, stickerPath } from './photo';

export type PhotoSticker = Database['public']['Tables']['space_stickers']['Row'];

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: photoStickerError(e as { message?: string }) };
}

/** The room's stickers that were not removed, newest first. RLS limits it to my couple room. */
export async function loadStickers(spaceId: string): Promise<Result<PhotoSticker[]>> {
  try {
    const { data, error } = await supabase
      .from('space_stickers')
      .select('*')
      .eq('space_id', spaceId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(200);
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Uploads the finished sticker once and records it. `id` stays the same when the person retries,
 * so a lost answer cannot store it twice.
 */
export async function saveSticker(
  spaceId: string,
  id: string,
  webp: ArrayBuffer,
): Promise<Result<PhotoSticker>> {
  try {
    const upload = await supabase.storage
      .from(STICKER_BUCKET)
      // The path is new for every sticker and files never change, so caches may keep it long.
      .upload(stickerPath(spaceId, id), webp, {
        contentType: 'image/webp',
        cacheControl: '31536000',
      });
    // "Already exists" is the retry of an upload that did arrive.
    if (upload.error && !/exists|duplicate/i.test(upload.error.message)) return fail(upload.error);
    const { data, error } = await supabase.rpc('add_sticker', { p_space: spaceId, p_id: id });
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** Hides a sticker from both trays. Messages that show it keep it. */
export async function removeSticker(id: string): Promise<Result<true>> {
  try {
    const { error } = await supabase.rpc('remove_sticker', { p_id: id });
    return error ? fail(error) : { data: true, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** A short-lived link to a sticker file of a private bucket. */
export async function stickerLink(bucket: string, path: string): Promise<Result<string>> {
  try {
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 3600);
    return error ? fail(error) : { data: data.signedUrl, error: null };
  } catch (e) {
    return fail(e);
  }
}
