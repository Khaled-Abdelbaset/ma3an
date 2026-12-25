import { QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';

import { editMessage } from './api';
import { saveEdit } from './edit-message';
import { attachLinkPreview } from './links/attach';
import { keepMessage } from './local/room';
import { buildThread } from './logic';
import type { History, Message } from './types';

jest.mock('./links/attach', () => ({ attachLinkPreview: jest.fn() }));
jest.mock('./local/room', () => ({ keepMessage: jest.fn(), forgetMessage: jest.fn() }));
jest.mock('./api', () => ({ editMessage: jest.fn() }));
const editMock = jest.mocked(editMessage);

const row: Message = {
  id: 'm1',
  space_id: 's',
  sender_id: 'u',
  client_id: 'c1',
  kind: 'text',
  body: 'helo',
  item_id: null,
  created_at: '2026-12-24T10:00:00+00:00',
  deleted_at: null,
  edited_at: null,
  reply_to: null,
  pinned_at: null,
  pinned_by: null,
};
const edited: Message = { ...row, body: 'hello', edited_at: '2026-12-24T10:01:00+00:00' };

function setup() {
  // No garbage-collection timers, so Jest can exit.
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  client.setQueryData<History>(queryKeys.roomMessages('u', 's'), {
    pages: [[row]],
    pageParams: [null],
  });
  const room = { client, userId: 'u', spaceId: 's' };
  const shown = () => client.getQueryData<History>(queryKeys.roomMessages('u', 's'))!.pages[0][0];
  return { client, room, shown };
}

beforeEach(() => editMock.mockReset());

it("writes the server's row into the loaded history and marks copies of it stale", async () => {
  const { client, room, shown } = setup();
  const copies = [queryKeys.roomPins('u', 's'), queryKeys.roomSearch('u', 's', 'helo')] as const;
  for (const queryKey of copies) client.setQueryData(queryKey, [row]);
  editMock.mockResolvedValue({ data: edited, error: null });
  await expect(saveEdit(room, 'm1', 'hello')).resolves.toBeNull();
  expect(shown()).toEqual(edited);
  expect(keepMessage).toHaveBeenCalledWith(room, edited, false);
  expect(attachLinkPreview).toHaveBeenCalledWith(room, edited);
  for (const queryKey of copies) {
    expect(client.getQueryState(queryKey)!.isInvalidated).toBe(true);
  }
});

it('changes nothing and says why when refused', async () => {
  const { room, shown } = setup();
  editMock.mockResolvedValue({ data: null, error: 'offline' });
  await expect(saveEdit(room, 'm1', 'hello')).resolves.toBe('offline');
  expect(shown()).toEqual(row);
});

it('marks an edited message in the chat, but not once it is unsent', () => {
  const thread = (message: Message) => buildThread([message], [], 'u', undefined)[0];
  expect(thread(edited)).toMatchObject({ text: 'hello', edited: true });
  expect(thread(row)).not.toHaveProperty('edited');
  const unsent = { ...edited, body: null, deleted_at: edited.edited_at };
  expect(thread(unsent)).not.toHaveProperty('edited');
});
