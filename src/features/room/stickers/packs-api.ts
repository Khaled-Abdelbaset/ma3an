import { supabase } from '@/lib/supabase';

import type { Result } from '../api';
import { photoStickerError } from './photo-errors';
import type { PackRow } from './packs';

/** The whole catalog: small, and the same for everyone. */
export async function loadStickerPacks(): Promise<Result<PackRow[]>> {
  try {
    const { data, error } = await supabase
      .from('sticker_packs')
      .select(
        'id, title_ar, title_en, credit, position, hidden, pack_stickers(name, format, label_ar, label_en, position)',
      );
    return error
      ? { data: null, error: photoStickerError(error) }
      : { data: data as PackRow[], error: null };
  } catch (e) {
    return { data: null, error: photoStickerError(e as { message?: string }) };
  }
}
