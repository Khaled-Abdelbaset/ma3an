import { supabase } from '@/lib/supabase';

import { avatarPath, avatarSource, AVATAR_BUCKET, profileErrorMessage } from './logic';
import type { Result } from './api';

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: profileErrorMessage(e as { message?: string }) };
}

/** A link the Avatar can draw: the Google link as is, or a signed link for a private file. */
export async function resolveAvatarUrl(avatarUrl: string | null): Promise<string | null> {
  const source = avatarSource(avatarUrl);
  if (source.kind === 'none') return null;
  if (source.kind === 'url') return source.url;
  try {
    const { data, error } = await supabase.storage
      .from(AVATAR_BUCKET)
      .createSignedUrl(source.path, 3600);
    return error ? null : data.signedUrl;
  } catch {
    return null;
  }
}

async function removeFile(avatarUrl: string | null): Promise<void> {
  const source = avatarSource(avatarUrl);
  if (source.kind !== 'path') return;
  try {
    await supabase.storage.from(AVATAR_BUCKET).remove([source.path]);
  } catch {
    // An orphan file is harmless; the profile already points elsewhere.
  }
}

/** Uploads the resized photo, points my profile at it, then deletes the previous file. */
export async function setMyAvatar(
  myId: string,
  bytes: ArrayBuffer,
  previous: string | null,
): Promise<Result<string>> {
  try {
    const path = avatarPath(myId, Date.now());
    const upload = await supabase.storage
      .from(AVATAR_BUCKET)
      .upload(path, bytes, { contentType: 'image/jpeg' });
    if (upload.error) return fail(upload.error);
    const { error } = await supabase.from('profiles').update({ avatar_url: path }).eq('id', myId);
    if (error) {
      await removeFile(path);
      return fail(error);
    }
    await removeFile(previous);
    return { data: path, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** Removes my photo; the profile falls back to the initials. */
export async function removeMyAvatar(
  myId: string,
  previous: string | null,
): Promise<Result<null>> {
  try {
    const { error } = await supabase.from('profiles').update({ avatar_url: null }).eq('id', myId);
    if (error) return fail(error);
    await removeFile(previous);
    return { data: null, error: null };
  } catch (e) {
    return fail(e);
  }
}
