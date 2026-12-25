import { QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';
import { isPersistable } from '@/lib/query/policy';

import { deleteMessageForMe, unsendMessage } from './api';
import { deleteForMe, unsend } from './delete-message';
import { forgetMessage, keepMessage } from './local/room';
import type { History, Message } from './types';

jest.mock('./local/room', () => ({ keepMessage: jest.fn(), forgetMessage: jest.fn() }));
jest.mock('./api', () => ({ unsendMessage: jest.fn(), deleteMessageForMe: jest.fn() }));
const unsendMock = jest.mocked(unsendMessage);
const hideMock = jest.mocked(deleteMessageForMe);

const row: Message = {
  id: 'm1',
  space_id: 's',
  sender_id: 'u',
  client_id: 'c1',
  kind: 'text',
  body: 'hello',
  item_id: null,
  created_at: '2026-12-23T10:00:00+00:00',
  deleted_at: null,
  edited_at: null,
  reply_to: null,
  pinned_at: null,
  pinned_by: null,
};

function setup() {
  // No garbage-collection timers, so Jest can exit.
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  client.setQueryData<History>(queryKeys.roomMessages('u', 's'), {
    pages: [[row]],
    pageParams: [null],
  });
  const room = { client, userId: 'u', spaceId: 's' };
  const shown = () => client.getQueryData<History>(queryKeys.roomMessages('u', 's'))!.pages[0][0];
  const hidden = () => client.getQueryData<string[]>(queryKeys.roomHidden('u', 's')) ?? [];
  return { client, room, shown, hidden };
}

beforeEach(() => {
  jest.clearAllMocks();
  unsendMock.mockReset();
  hideMock.mockReset();
});

describe('unsend', () => {
  it("empties the message at once and keeps the server's row", async () => {
    const { room, shown } = setup();
    const server = { ...row, body: null, deleted_at: '2026-12-23T10:01:00+00:00' };
    unsendMock.mockResolvedValue({ data: server, error: null });
    const done = unsend(room, row);
    expect(shown().body).toBeNull();
    expect(shown().deleted_at).not.toBeNull();
    await expect(done).resolves.toBeNull();
    expect(shown()).toEqual(server);
    expect(keepMessage).toHaveBeenCalledWith(room, server, false);
  });

  it('brings the message back and says why when the server refuses', async () => {
    const { room, shown } = setup();
    unsendMock.mockResolvedValue({ data: null, error: 'too late' });
    await expect(unsend(room, row)).resolves.toBe('too late');
    expect(keepMessage).not.toHaveBeenCalled();
    expect(shown()).toEqual(row);
  });
});

describe('delete for me', () => {
  it('hides the message at once, without removing it from the loaded pages', async () => {
    const { room, hidden, shown } = setup();
    hideMock.mockResolvedValue({ data: true, error: null });
    const done = deleteForMe(room, 'm1');
    expect(hidden()).toEqual(['m1']);
    await expect(done).resolves.toBeNull();
    expect(shown().id).toBe('m1');
    expect(forgetMessage).toHaveBeenCalledWith(room, 'm1');
  });

  it('shows it again when it fails', async () => {
    const { room, hidden } = setup();
    hideMock.mockResolvedValue({ data: null, error: 'offline' });
    await expect(deleteForMe(room, 'm1')).resolves.toBe('offline');
    expect(forgetMessage).not.toHaveBeenCalled();
    expect(hidden()).toEqual([]);
  });
});

it('keeps the hidden ids off the disk', async () => {
  const { client, room } = setup();
  hideMock.mockResolvedValue({ data: true, error: null });
  await deleteForMe(room, 'm1');
  const query = client.getQueryCache().find({ queryKey: queryKeys.roomHidden('u', 's') })!;
  expect(isPersistable(query)).toBe(false);
});
