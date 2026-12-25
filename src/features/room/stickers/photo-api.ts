import { toBase64 } from '@/features/crypto/bytes';
import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

import type { Result } from '../api';
import { fetchPlain, fileMeta, keepSealedFile, rememberFile, sealBytes } from '../sealed/files';
import { openValue } from '../sealed/open';
import { currentUserId, retryStale, sealing } from '../sealed/sealing';
import { roomStore } from '../local';
import { photoStickerError } from './photo-errors';
import { STICKER_BUCKET, stickerPath } from './photo';

export type PhotoSticker = Database['public']['Tables']['space_stickers']['Row'];

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: photoStickerError(e as { message?: string }) };
}

/** The key of a sealed sticker's file comes with it. */
export async function openStickers(rows: PhotoSticker[]): Promise<PhotoSticker[]> {
  if (!rows.some((row) => row.sealed)) return rows;
  const userId = await currentUserId();
  for (const row of rows) {
    if (!row.sealed) continue;
    const payload = await openValue(userId, row, {
      table: 'space_stickers',
      spaceId: row.space_id,
      senderId: row.created_by,
      itemId: row.id,
    });
    if (payload?.file) await rememberFile({ userId, spaceId: row.space_id }, payload.file);
  }
  return rows;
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
    return error ? fail(error) : { data: await openStickers(data), error: null };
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
    const how = await sealing(spaceId);
    if (how.mode === 'refused') return { data: null, error: how.error };
    const sealed =
      how.mode === 'sealed' ? sealBytes({ spaceId, fileId: id, variant: 'main' }, webp) : null;
    const upload = await supabase.storage
      .from(STICKER_BUCKET)
      // The path is new for every sticker and files never change, so caches may keep it long.
      .upload(stickerPath(spaceId, id), sealed?.bytes ?? webp, {
        contentType: sealed ? 'application/octet-stream' : 'image/webp',
        cacheControl: '31536000',
      });
    // "Already exists" is the retry of an upload that did arrive.
    if (upload.error && !/exists|duplicate/i.test(upload.error.message)) return fail(upload.error);
    if (!sealed) {
      const { data, error } = await supabase.rpc('add_sticker', { p_space: spaceId, p_id: id });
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
      return supabase.rpc('add_sealed_sticker', {
        p_space: spaceId,
        p_id: id,
        p_sealed: sealer.seal({ table: 'space_stickers', spaceId, itemId: id }, 1, {
          file: { id, key: sealed.key, sha256: sealed.sha256, bytes: sealed.size },
        }),
        p_sender_key: sealer.senderKey,
        p_recipient_key: sealer.recipientKey,
      });
    });
    if (refused) return { data: null, error: refused };
    return error || !data ? fail(error) : { data: (await openStickers([data]))[0], error: null };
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

/**
 * The picture of a sealed photo sticker, opened: a file of the phone's copy, or with `inMemory`
 * (inside a secret) a data URI that writes nothing. Null for a sticker that is not encrypted.
 */
export async function openedSticker(
  spaceId: string,
  id: string,
  inMemory: boolean,
): Promise<string | null> {
  const scope = { userId: await currentUserId(), spaceId };
  const name = `${STICKER_BUCKET}/${stickerPath(spaceId, id)}`;
  if (!inMemory) {
    const kept = await roomStore.fileUri(scope, name);
    if (kept) return kept;
  }
  let file = await fileMeta(scope, id);
  if (!file) {
    // Also one removed from the tray since: the messages that show it keep it.
    const { data } = await supabase.from('space_stickers').select('*').eq('id', id).maybeSingle();
    if (!data?.sealed) return null;
    await openStickers([data]);
    file = await fileMeta(scope, id);
    if (!file) return null;
  }
  const url = await stickerLink(STICKER_BUCKET, stickerPath(spaceId, id));
  if (url.error !== null) throw new Error(url.error);
  if (!inMemory) return keepSealedFile(scope, name, url.data, file);
  return `data:image/webp;base64,${toBase64(await fetchPlain(url.data, file, spaceId))}`;
}
