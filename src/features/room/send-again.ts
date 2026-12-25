/**
 * PB9: a message of mine the server removed before my partner's phone saved it is sent again, as
 * a new message, from this phone's copy. The old one goes from my chat once the new one is safe.
 */
import type { QueryClient } from '@tanstack/react-query';

import { deleteForMe } from './delete-message';
import { roomStore } from './local';
import { mediaRecord } from './local/media';
import { photoFile, voiceFile } from './local/row';
import * as media from './media/outbox';
import type { SoundItem } from './media/logic';
import * as outbox from './outbox';
import type { Message } from './types';

type Room = { client: QueryClient; userId: string; spaceId: string };

/** False when this phone does not have what it takes. */
export async function sendAgain(room: Room, message: Message): Promise<boolean> {
  const { kind, body, item_id: id, reply_to: replyTo, spaceId } = { ...message, ...room };
  if (kind === 'text' && body) {
    // The text outbox is on disk, so the words are safe at once.
    void outbox.send(room, body, replyTo ?? undefined);
  } else if (kind === 'sticker' && id) {
    void outbox.sendSticker(room, id, replyTo ?? undefined);
  } else if (kind === 'sound' && id) {
    void media.sendSound(room, id as SoundItem);
  } else if ((kind === 'photo' || kind === 'voice') && id) {
    const record = (await mediaRecord(room, id)).data;
    if (kind === 'photo') {
      const uri = await roomStore.fileUri(room, photoFile(spaceId, id));
      const thumbUri = await roomStore.fileUri(room, photoFile(spaceId, id, true));
      if (!uri || !thumbUri) return false;
      const size = { width: record?.width ?? 1080, height: record?.height ?? 1080 };
      // A failed one waits in the outbox with these files, so the old message stays.
      if (!(await media.sendPhoto(room, { uri, thumbUri, ...size }))) return false;
    } else {
      const uri = await roomStore.fileUri(room, voiceFile(spaceId, id));
      if (!uri) return false;
      const sent = await media.sendVoice(room, {
        uri,
        durationMs: record?.duration_ms ?? 1000,
        waveform: record?.waveform ?? [],
      });
      if (!sent) return false;
    }
  } else return false;
  await deleteForMe(room, message.id);
  return true;
}
