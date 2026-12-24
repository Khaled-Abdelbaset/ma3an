import { QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';
import { isPersistable } from '@/lib/query/policy';

import { sendMessage } from './api';
import { discard, retry, send, sendSticker } from './outbox';
import type { History, Message, Outgoing } from './types';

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

beforeEach(() => sendMock.mockReset());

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
    expect(sendMock).toHaveBeenLastCalledWith('s', expect.any(String), '', 'noto/2764', undefined);
    expect(outbox()).toEqual([]);
    expect(history()).toMatchObject([{ item_id: 'noto/2764' }]);
  });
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
