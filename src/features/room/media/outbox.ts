import type { QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';

import { roomStore } from '../local';
import { keepMessage } from '../local/room';
import { photoFile, voiceFile } from '../local/row';
import { newClientId, withMessage } from '../logic';
import { sealBytes } from '../sealed/files';
import { sealing, type Sealer } from '../sealed/sealing';
import type { History, Message, Outgoing } from '../types';
import { sendMediaMessage, sendSealedMedia, sendSoundMessage, uploadMedia } from './api';
import { mediaErrorMessage } from './errors';
import {
  photoPath,
  voicePath,
  type LocalPhoto,
  type LocalVoice,
  type MessageMedia,
  type SoundItem,
} from './logic';

/**
 * Photos, voice notes and sounds on their way, kept apart from the text outbox. Like it, they
 * live in memory only: they survive leaving the screen, not closing the app. A failed one keeps
 * its id, so a retry cannot send it twice and files already uploaded are not sent again.
 */
type Room = { client: QueryClient; userId: string; spaceId: string };

const key = (room: Room) => queryKeys.roomMediaOutbox(room.userId, room.spaceId);

function update(room: Room, change: (items: Outgoing[]) => Outgoing[]) {
  room.client.setQueryData<Outgoing[]>(key(room), (items) => change(items ?? []));
}

function patch(room: Room, clientId: string, changes: Partial<Outgoing>) {
  update(room, (items) =>
    items.map((item) => (item.clientId === clientId ? { ...item, ...changes } : item)),
  );
}

function progress(room: Room, clientId: string, share: number) {
  update(room, (items) =>
    items.map((item) =>
      item.clientId === clientId && item.media
        ? { ...item, media: { ...item.media, progress: share } }
        : item,
    ),
  );
}

async function fileBytes(uri: string): Promise<ArrayBuffer> {
  return (await fetch(uri)).arrayBuffer();
}

/** Uploads what the media needs, then sends the message. Returns it, or why not. */
async function deliver(
  room: Room,
  clientId: string,
  media: MessageMedia,
): Promise<Message | string> {
  if (media.kind === 'sound') {
    const sent = await sendSoundMessage(room.spaceId, clientId, media.id);
    return sent.error ?? sent.data!;
  }
  const report = (share: number) => progress(room, clientId, share);
  // Before anything is uploaded: a refused send leaves no files behind.
  const how = await sealing(room.spaceId);
  if (how.mode === 'refused') return how.error;
  if (how.mode === 'sealed') return deliverSealed(room, clientId, media, how.sealer, report);
  if (media.photo) {
    const thumb = await uploadMedia(
      photoPath(room.spaceId, clientId, true),
      await fileBytes(media.photo.thumbUri),
      'image/jpeg',
      (share) => report(share * 0.1),
    );
    if (thumb) return thumb;
    const photo = await uploadMedia(
      photoPath(room.spaceId, clientId),
      await fileBytes(media.photo.uri),
      'image/jpeg',
      (share) => report(0.1 + share * 0.9),
    );
    if (photo) return photo;
    const sent = await sendMediaMessage({
      spaceId: room.spaceId,
      id: clientId,
      kind: 'photo',
      width: media.photo.width,
      height: media.photo.height,
    });
    return sent.error ?? sent.data!;
  }
  if (!media.voice) return mediaErrorMessage(null);
  const failed = await uploadMedia(
    voicePath(room.spaceId, clientId),
    await fileBytes(media.voice.uri),
    'audio/mp4',
    report,
  );
  if (failed) return failed;
  const sent = await sendMediaMessage({
    spaceId: room.spaceId,
    id: clientId,
    kind: 'voice',
    durationMs: media.voice.durationMs,
    waveform: media.voice.waveform,
  });
  return sent.error ?? sent.data!;
}

/** The same, with every file encrypted and its details inside the message. */
async function deliverSealed(
  room: Room,
  clientId: string,
  media: MessageMedia,
  sealer: Sealer,
  report: (share: number) => void,
): Promise<Message | string> {
  const { spaceId } = room;
  const id = clientId;
  const put = (path: string, bytes: ArrayBuffer, share: (done: number) => void) =>
    uploadMedia(path, bytes, 'application/octet-stream', share);
  const seal = async (uri: string, variant: 'main' | 'thumb') =>
    sealBytes({ spaceId, fileId: id, variant }, await fileBytes(uri));

  if (media.photo) {
    const thumb = await seal(media.photo.thumbUri, 'thumb');
    const main = await seal(media.photo.uri, 'main');
    const failed =
      (await put(photoPath(spaceId, id, true), thumb.bytes, (s) => report(s * 0.1))) ??
      (await put(photoPath(spaceId, id), main.bytes, (s) => report(0.1 + s * 0.9)));
    if (failed) return failed;
    const sent = await sendSealedMedia(sealer, {
      spaceId,
      id,
      kind: 'photo',
      file: {
        id,
        key: main.key,
        sha256: main.sha256,
        thumbSha256: thumb.sha256,
        bytes: main.size,
        w: media.photo.width,
        h: media.photo.height,
      },
    });
    return sent.error ?? sent.data!;
  }
  if (!media.voice) return mediaErrorMessage(null);
  const voice = await seal(media.voice.uri, 'main');
  const failed = await put(voicePath(spaceId, id), voice.bytes, report);
  if (failed) return failed;
  const sent = await sendSealedMedia(sealer, {
    spaceId,
    id,
    kind: 'voice',
    file: {
      id,
      key: voice.key,
      sha256: voice.sha256,
      bytes: voice.size,
      ms: media.voice.durationMs,
      wave: media.voice.waveform,
    },
  });
  return sent.error ?? sent.data!;
}

/** True once the message is sent and this phone's copy of its files is made. */
async function dispatch(room: Room, clientId: string, media: MessageMedia): Promise<boolean> {
  let result: Message | string;
  try {
    result = await deliver(room, clientId, media);
  } catch (e) {
    result = mediaErrorMessage(e as { message?: string });
  }
  if (typeof result === 'string') {
    patch(room, clientId, { status: 'failed', error: result });
    return false;
  }
  const message = result;
  // The confirmed row goes into the history before the pending one leaves: no flicker.
  room.client.setQueryData<History>(queryKeys.roomMessages(room.userId, room.spaceId), (history) =>
    history ? withMessage(history, message, true) : history,
  );
  update(room, (items) => items.filter((item) => item.clientId !== clientId));
  const kept = keepSent(room, message, media).catch(() => undefined);
  // The Room holds one file more: the 80 % warning may be due.
  if (media.kind !== 'sound') {
    void room.client.invalidateQueries({
      queryKey: queryKeys.roomStorage(room.userId, room.spaceId),
    });
  }
  await kept;
  return true;
}

/** My own photo or voice note is already on this phone: copied, not downloaded again. */
async function keepSent(room: Room, message: Message, media: MessageMedia) {
  const epoch = roomStore.epoch();
  const { spaceId } = room;
  const copy = (name: string, uri: string) => roomStore.saveFile(room, name, uri, epoch);
  if (media.photo && message.item_id) {
    await copy(photoFile(spaceId, message.item_id, true), media.photo.thumbUri);
    await copy(photoFile(spaceId, message.item_id), media.photo.uri);
  } else if (media.voice && message.item_id) {
    await copy(voiceFile(spaceId, message.item_id), media.voice.uri);
  }
  keepMessage(room, message, true);
}

function start(room: Room, media: (clientId: string) => MessageMedia): Promise<boolean> {
  const clientId = newClientId();
  const item: Outgoing = {
    clientId,
    body: '',
    media: media(clientId),
    createdAt: new Date().toISOString(),
    status: 'sending',
    error: null,
  };
  update(room, (items) => [...items, item]);
  return dispatch(room, clientId, item.media!);
}

export function sendPhoto(room: Room, photo: LocalPhoto): Promise<boolean> {
  return start(room, (id) => ({ kind: 'photo', id, photo, progress: 0 }));
}

export function sendVoice(room: Room, voice: LocalVoice): Promise<boolean> {
  return start(room, (id) => ({ kind: 'voice', id, voice, progress: 0 }));
}

export function sendSound(room: Room, sound: SoundItem): Promise<boolean> {
  return start(room, () => ({ kind: 'sound', id: sound }));
}

/** Does nothing for a message that is not mine here or has not failed. */
export function retryMedia(room: Room, clientId: string): Promise<unknown> {
  const item = room.client
    .getQueryData<Outgoing[]>(key(room))
    ?.find((o) => o.clientId === clientId);
  if (!item?.media || item.status !== 'failed') return Promise.resolve();
  patch(room, clientId, { status: 'sending', error: null });
  return dispatch(room, clientId, item.media);
}

/** The connection is back: try everything that failed. */
export function retryAllMedia(room: Room): Promise<unknown> {
  const items = room.client.getQueryData<Outgoing[]>(key(room)) ?? [];
  return Promise.all(items.map((item) => retryMedia(room, item.clientId)));
}

export function discardMedia(room: Room, clientId: string) {
  update(room, (items) => items.filter((item) => item.clientId !== clientId));
}
