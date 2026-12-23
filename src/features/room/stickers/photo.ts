/** Pure rules of photo sticker ids and paths. A message stores `u/<sticker id>`. */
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
 * The ids of a recent or favourite list that can still be picked: a removed photo sticker, or one
 * of another room, is left out once the room's list is known.
 */
export function pickable(ids: readonly string[], live: ReadonlySet<string> | null): string[] {
  return ids.filter((id) => photoStickerId(id) === null || (live?.has(id) ?? false));
}
