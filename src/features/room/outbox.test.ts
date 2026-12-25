import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';

import { clearOfflineQueues, createOfflineQueue } from '@/lib/offline-queue';
import { queryKeys } from '@/lib/query/keys';
import { isPersistable } from '@/lib/query/policy';

import { sendMessage } from './api';
import { attachLinkPreview } from './links/attach';
import { keepMessage } from './local/room';
import { discard, flush, MAX_WAIT_MS, restore, retry, send, sendSticker } from './outbox';
import type { History, Message, Outgoing } from './types';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('./links/attach', () => ({ attachLinkPreview: jest.fn() }));
jest.mock('./local/room', () => ({ keepMessage: jest.fn(), forgetMessage: jest.fn() }));
jest.mock('./api', () => ({ sendMessage: jest.fn() }));
const sendMock = jest.mocked(sendMessage);

const row = (clientId: string, body: string): Message => ({
  id: `id-${clientId}`,
  space_id: 's',
  sender_id: 'u',
  client_id: clientId,
  kind: 'text',
  body,
  item_id: null,
  created_at: '2026-12-23T10:00:00+00:00',
  deleted_at: null,
  edited_at: null,
  reply_to: null,
  pinned_at: null,
  pinned_by: null,
});

function setup() {
  // No garbage-collection timers, so Jest can exit.
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  client.setQueryData<History>(queryKeys.roomMessages('u', 's'), {
    pages: [[]],
    pageParams: [null],
  });
  const room = { client, userId: 'u', spaceId: 's' };
  const outbox = () => client.getQueryData<Outgoing[]>(queryKeys.roomOutbox('u', 's')) ?? [];
  const history = () => client.getQueryData<History>(queryKeys.roomMessages('u', 's'))!.pages[0];
  return { room, outbox, history };
}

beforeEach(async () => {
  sendMock.mockReset();
  await AsyncStorage.clear();
});

/** What is on disk, after the writes already asked for. */
const onDisk = () => createOfflineQueue<{ id: string; body: string }>('messages').list('u');
const unreachable = { data: null, error: 'no network', transient: true };
const deliver = async (_s: string, clientId: string, body: string) => ({
  data: row(clientId, body),
  error: null,
});

describe('room outbox', () => {
  it('shows the message at once, then moves it into the history', async () => {
    const { room, outbox, history } = setup();
    sendMock.mockImplementation(async (_s, clientId, body) => ({
      data: row(clientId, body),
      error: null,
    }));
    const done = send(room, '  hi  ');
    expect(outbox()).toMatchObject([{ body: 'hi', status: 'sending' }]);
    await done;
    expect(outbox()).toEqual([]);
    expect(history().map((m) => m.body)).toEqual(['hi']);
    expect(keepMessage).toHaveBeenCalledWith(room, history()[0], true);
    expect(attachLinkPreview).toHaveBeenCalledWith(room, history()[0]);
  });

  it('ignores blank text', async () => {
    const { room, outbox } = setup();
    await send(room, '   ');
    expect(outbox()).toEqual([]);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it('keeps a failed message and retries it with the same client id', async () => {
    const { room, outbox, history } = setup();
    sendMock.mockResolvedValueOnce({ data: null, error: 'no network' });
    await send(room, 'hi');
    expect(outbox()).toMatchObject([{ status: 'failed', error: 'no network' }]);
    const { clientId } = outbox()[0];
    sendMock.mockResolvedValueOnce({ data: row(clientId, 'hi'), error: null });
    await retry(room, clientId);
    expect(sendMock.mock.calls[1][1]).toBe(clientId);
    expect(outbox()).toEqual([]);
    expect(history()).toHaveLength(1);
  });

  it('can give up on a failed message', async () => {
    const { room, outbox } = setup();
    sendMock.mockResolvedValue({ data: null, error: 'x' });
    await send(room, 'hi');
    discard(room, outbox()[0].clientId);
    expect(outbox()).toEqual([]);
  });

  it('never writes room data to disk', () => {
    for (const key of [
      queryKeys.roomMessages('u', 's'),
      queryKeys.roomReceipts('u', 's'),
      queryKeys.roomOutbox('u', 's'),
    ]) {
      expect(isPersistable({ queryKey: key })).toBe(false);
    }
  });

  it('sends a sticker by its id, and again after a failure', async () => {
    const { room, outbox, history } = setup();
    sendMock.mockResolvedValueOnce({ data: null, error: 'offline' });
    await sendSticker(room, 'noto/2764');
    expect(outbox()).toMatchObject([{ itemId: 'noto/2764', body: '', status: 'failed' }]);

    sendMock.mockImplementationOnce(async (_s, clientId) => ({
      data: { ...row(clientId, ''), kind: 'sticker', body: null, item_id: 'noto/2764' },
      error: null,
    }));
    await retry(room, outbox()[0].clientId);
    expect(sendMock).toHaveBeenLastCalledWith('s', expect.any(String), '', 'noto/2764');
    expect(outbox()).toEqual([]);
    expect(history()).toMatchObject([{ item_id: 'noto/2764' }]);
  });
});

describe('offline outbox', () => {
  it('keeps messages waiting on disk and sends them in order, once each', async () => {
    const { room, outbox, history } = setup();
    sendMock.mockResolvedValue(unreachable);
    await send(room, 'first');
    await send(room, 'second');
    expect(outbox()).toMatchObject([
      { body: 'first', status: 'waiting' },
      { body: 'second', status: 'waiting' },
    ]);
    // The second one never jumped the queue.
    expect(sendMock.mock.calls.every((call) => call[2] === 'first')).toBe(true);
    expect((await onDisk()).map((i) => i.body)).toEqual(['first', 'second']);

    const ids = outbox().map((o) => o.clientId);
    sendMock.mockReset();
    sendMock.mockImplementation(deliver);
    await Promise.all([flush(room.client, 'u'), flush(room.client, 'u')]);
    expect(sendMock.mock.calls.map((call) => call[1])).toEqual(ids);
    expect(outbox()).toEqual([]);
    expect(history()).toHaveLength(2);
    expect(await onDisk()).toEqual([]);
  });

  it('sends after the app was closed, with the same client id', async () => {
    const before = setup();
    sendMock.mockResolvedValue(unreachable);
    await send(before.room, 'later');
    const { clientId } = before.outbox()[0];

    const after = setup();
    sendMock.mockReset();
    sendMock.mockImplementation(deliver);
    await restore(after.room.client, 'u');
    expect(sendMock).toHaveBeenCalledWith('s', clientId, 'later');
    expect(after.history()).toHaveLength(1);
    expect(await onDisk()).toEqual([]);
  });

  it('drops a message that waited too long', async () => {
    const before = setup();
    sendMock.mockResolvedValue(unreachable);
    await send(before.room, 'old news');

    const after = setup();
    sendMock.mockReset();
    await restore(after.room.client, 'u', Date.now() + MAX_WAIT_MS + 1);
    expect(sendMock).not.toHaveBeenCalled();
    expect(after.outbox()).toEqual([]);
    expect(await onDisk()).toEqual([]);
  });

  it('lets a refused message stand aside for the next one', async () => {
    const { room, outbox, history } = setup();
    sendMock.mockResolvedValueOnce({ data: null, error: 'refused' });
    sendMock.mockImplementation(deliver);
    const first = send(room, 'bad');
    await Promise.all([first, send(room, 'good')]);
    expect(outbox()).toMatchObject([{ body: 'bad', status: 'failed' }]);
    expect(history().map((m) => m.body)).toEqual(['good']);
  });

  it('leaves nothing on the phone after sign-out, even with a send in flight', async () => {
    const { room } = setup();
    let answer: (value: typeof unreachable) => void = () => undefined;
    sendMock.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const done = send(room, 'secret');
    await new Promise((resolve) => setTimeout(resolve, 0));
    room.client.clear();
    await clearOfflineQueues();
    answer(unreachable);
    await done;
    expect(await onDisk()).toEqual([]);
  });

  it('forgets a discarded waiting message', async () => {
    const { room, outbox } = setup();
    sendMock.mockResolvedValue(unreachable);
    await send(room, 'never mind');
    discard(room, outbox()[0].clientId);
    expect(outbox()).toEqual([]);
    expect(await onDisk()).toEqual([]);
  });

  it('sends a reply with the message it answers, also on a retry', async () => {
    const { room, outbox } = setup();
    sendMock.mockResolvedValueOnce({ data: null, error: 'no network' });
    await send(room, 'yes', 'question');
    const { clientId } = outbox()[0];
    expect(outbox()[0].replyTo).toBe('question');
    sendMock.mockResolvedValueOnce({ data: row(clientId, 'yes'), error: null });
    await retry(room, clientId);
    expect(sendMock.mock.calls.map((call) => call[4])).toEqual(['question', 'question']);
  });
});
