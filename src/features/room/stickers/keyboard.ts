/**
 * MA3-249: a picture from the keyboard becomes a sticker of the room, saved for both partners,
 * and is sent. The native module has already made the file (at most 512 px and 100 KB).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';

import { newClientId } from '../logic';
import * as outbox from '../outbox';
import { loadStickers, saveSticker } from './photo-api';
import { photoStickerError } from './photo-errors';
import { photoItemId } from './photo';

type Room = { client: QueryClient; userId: string; spaceId: string };

/** How many keyboard pictures are remembered: the room's sticker limit. */
const SEEN_MAX = 200;

/** hash of the keyboard's picture -> the sticker made from it, oldest first. */
type Seen = [hash: string, stickerId: string][];

const keyOf = (room: Room) => `stickers:keyboard:v1:${room.userId}:${room.spaceId}`;

async function readSeen(room: Room): Promise<Seen> {
  try {
    const value: unknown = JSON.parse((await AsyncStorage.getItem(keyOf(room))) ?? '[]');
    return Array.isArray(value) ? (value as Seen) : [];
  } catch {
    return [];
  }
}

/**
 * The sticker already made from this picture, if the room still has it. A keyboard sticker is
 * sent again and again: without this every send would add a copy to the tray, up to its limit.
 */
async function existing(room: Room, seen: Seen, hash: string): Promise<string | null> {
  const stickerId = seen.find(([h]) => h === hash)?.[1];
  if (!stickerId) return null;
  const live = await loadStickers(room.spaceId);
  return live.data?.some((s) => s.id === stickerId) ? stickerId : null;
}

/** Sends the picture and returns the message's sticker id, or says why it could not. */
export async function sendKeyboardSticker(
  room: Room,
  image: { uri: string; hash: string },
): Promise<{ itemId: string; error: null } | { itemId: null; error: string }> {
  try {
    const seen = await readSeen(room);
    let stickerId = await existing(room, seen, image.hash);
    if (!stickerId) {
      stickerId = newClientId();
      const webp = await (await fetch(image.uri)).arrayBuffer();
      const saved = await saveSticker(room.spaceId, stickerId, webp);
      if (saved.error !== null) return { itemId: null, error: saved.error };
      void room.client.invalidateQueries({
        queryKey: queryKeys.roomStickers(room.userId, room.spaceId),
      });
      const next: Seen = [...seen.filter(([h]) => h !== image.hash), [image.hash, stickerId]];
      await AsyncStorage.setItem(keyOf(room), JSON.stringify(next.slice(-SEEN_MAX))).catch(
        () => {},
      );
    }
    const itemId = photoItemId(stickerId);
    void outbox.sendSticker(room, itemId);
    return { itemId, error: null };
  } catch (e) {
    return { itemId: null, error: photoStickerError(e as { message?: string }) };
  }
}
