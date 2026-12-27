/** Pure rules of photo sticker ids and paths. A message stores `u/<sticker id>`. */
import { onlineSticker } from './online/registry';
import { statusSticker } from './status-catalog';

export const STICKER_BUCKET = 'space-stickers';

const PHOTO_ID = /^u\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

/** The sticker's own id, or null when the message id is not a photo sticker. */
export function photoStickerId(itemId: string): string | null {
  return PHOTO_ID.exec(itemId)?.[1] ?? null;
}

export function photoItemId(stickerId: string): string {
  return `u/${stickerId}`;
}

export function stickerPath(spaceId: string, stickerId: string): string {
  return `${spaceId}/${stickerId}.webp`;
}

/**
 * The ids of a recent or favourite list that can still be picked. Bundled ones always; a photo
 * sticker when the room's list has it; a pack sticker when a visible pack has it.
 */
export function pickable(
  ids: readonly string[],
  photos: ReadonlySet<string> | null,
  packs: ReadonlySet<string>,
): string[] {
  return ids.filter((id) => {
    if (id.startsWith('noto/') || statusSticker(id) || onlineSticker(id)) return true;
    return photoStickerId(id) === null ? packs.has(id) : (photos?.has(id) ?? false);
  });
}
