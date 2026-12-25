import { QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';

import { roomStore } from '../local';
import { keepMessage } from '../local/room';
import { buildThread } from '../logic';
import type { History, Message, Outgoing } from '../types';
import { sendMediaMessage, sendSoundMessage, uploadMedia } from './api';
import { discardMedia, retryAllMedia, sendPhoto, sendSound, sendVoice } from './outbox';

jest.mock('../local', () => ({ roomStore: { epoch: () => 0, saveFile: jest.fn() } }));
jest.mock('../local/room', () => ({ keepMessage: jest.fn() }));
jest.mock('./api', () => ({
  uploadMedia: jest.fn(),
  sendMediaMessage: jest.fn(),
  sendSoundMessage: jest.fn(),
}));

// A build without the crypto modules: the plain path.
jest.mock('../sealed/sealing', () => ({ sealing: async () => ({ mode: 'plain' }) }));

const upload = jest.mocked(uploadMedia);
const send = jest.mocked(sendMediaMessage);
const sound = jest.mocked(sendSoundMessage);

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  client.setQueryData<History>(queryKeys.roomMessages('me', 's'), {
    pages: [[]],
    pageParams: [null],
  });
  const room = { client, userId: 'me', spaceId: 's' };
  const pending = () => client.getQueryData<Outgoing[]>(queryKeys.roomMediaOutbox('me', 's')) ?? [];
  const history = () => client.getQueryData<History>(queryKeys.roomMessages('me', 's'))!.pages[0];
  return { client, room, pending, history };
}

const message = (kind: string, id: string): Message => ({
  id: `server-${id}`,
  space_id: 's',
  sender_id: 'me',
  client_id: id,
  kind,
  body: null,
  item_id: id,
  created_at: '2026-12-24T10:00:00Z',
  deleted_at: null,
  edited_at: null,
  reply_to: null,
  pinned_at: null,
  pinned_by: null,
});

const photo = { uri: 'file://p', thumbUri: 'file://t', width: 1200, height: 900 };

beforeEach(() => {
  jest.resetAllMocks();
  globalThis.fetch = jest.fn(async () => ({
    arrayBuffer: async () => new ArrayBuffer(4),
  })) as never;
  upload.mockResolvedValue(null);
  send.mockImplementation(async (a) => ({ data: message(a.kind, a.id), error: null }));
  sound.mockImplementation(async (_s, id) => ({ data: message('sound', id), error: null }));
});

describe('media outbox', () => {
  it('uploads the thumbnail and the photo, then sends and moves it to the history', async () => {
    const { room, pending, history } = setup();
    const done = sendPhoto(room, photo);
    expect(pending()).toMatchObject([{ status: 'sending', media: { kind: 'photo' } }]);
    await done;
    const id = history()[0].client_id;
    expect(upload.mock.calls.map((c) => c[0])).toEqual([
      `s/photo/${id}_thumb.jpg`,
      `s/photo/${id}.jpg`,
    ]);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ id, kind: 'photo', width: 1200, height: 900 }),
    );
    expect(pending()).toEqual([]);
  });

  it('keeps a failed voice note with its reason, and retries with the same id', async () => {
    const { room, pending, history } = setup();
    upload.mockResolvedValueOnce('offline');
    await sendVoice(room, { uri: 'file://v', durationMs: 3000, waveform: [1] });
    const [failed] = pending();
    expect(failed).toMatchObject({ status: 'failed', error: 'offline' });
    expect(send).not.toHaveBeenCalled();

    await retryAllMedia(room);
    expect(history()[0].client_id).toBe(failed.clientId);
    expect(pending()).toEqual([]);
  });

  it('sends a sound without uploading', async () => {
    const { room, history } = setup();
    await sendSound(room, 'kiss');
    expect(upload).not.toHaveBeenCalled();
    expect(history()).toHaveLength(1);
  });

  it('sends one of our own sounds by its id, and shows it as a sound', async () => {
    const { room, history } = setup();
    const item = 'u/0a1b2c3d-1111-4222-8333-444455556666' as const;
    sound.mockImplementationOnce(async (_s, id) => ({
      data: { ...message('sound', id), item_id: item },
      error: null,
    }));
    await sendSound(room, item);
    expect(sound).toHaveBeenCalledWith('s', expect.any(String), item);
    expect(upload).not.toHaveBeenCalled();
    const row = buildThread(history(), [], 'me', undefined).find((r) => r.type === 'message');
    expect(row).toMatchObject({ media: { kind: 'sound', id: item } });
  });

  it('can give up on a failed one', async () => {
    const { room, pending } = setup();
    sound.mockResolvedValueOnce({ data: null, error: 'no' });
    await sendSound(room, 'kiss');
    discardMedia(room, pending()[0].clientId);
    expect(pending()).toEqual([]);
  });
});

describe('media in the thread', () => {
  it('shows a pending and a sent photo as media, and an unsent one as deleted', () => {
    const pending: Outgoing = {
      clientId: 'a',
      body: '',
      media: { kind: 'photo', id: 'a', photo, progress: 0.5 },
      createdAt: '2026-12-24T11:00:00Z',
      status: 'sending',
      error: null,
    };
    const unsent = { ...message('voice', 'c'), item_id: null, deleted_at: '2026-12-24T10:01:00Z' };
    const rows = buildThread([message('photo', 'b'), unsent], [pending], 'me', undefined).filter(
      (r) => r.type === 'message',
    );

    expect(rows[0]).toMatchObject({ text: null, stickerId: null, media: { progress: 0.5 } });
    expect(rows[1]).toMatchObject({ media: { kind: 'photo', id: 'b' } });
    expect(rows[2]).toMatchObject({ deleted: true });
    expect(rows[2]).not.toHaveProperty('media');
  });
});

it('copies a sent photo from this phone instead of downloading it again', async () => {
  const { room } = setup();
  await sendPhoto(room, photo);
  await new Promise<void>((resolve) => setImmediate(() => resolve()));
  expect(jest.mocked(roomStore.saveFile).mock.calls.map((c) => c[2])).toEqual([
    'file://t',
    'file://p',
  ]);
  expect(keepMessage).toHaveBeenCalled();
});
