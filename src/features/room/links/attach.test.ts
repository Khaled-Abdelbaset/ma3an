import { QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';

import { keepMessage } from '../local/room';
import { storable } from '../local/row';
import { buildThread } from '../logic';
import type { History, Message } from '../types';
import { saveLinkPreview } from './api';
import { attachLinkPreview } from './attach';
import { buildPreview } from './build';

jest.mock('../local/room', () => ({ keepMessage: jest.fn() }));
jest.mock('./api', () => ({ saveLinkPreview: jest.fn() }));
jest.mock('./build', () => ({ buildPreview: jest.fn() }));

const message = {
  id: 'm1',
  client_id: 'c1',
  sender_id: 'u',
  space_id: 's',
  kind: 'text',
  body: 'see https://a.com/x',
  item_id: null,
  created_at: '2026-12-25T10:00:00Z',
  deleted_at: null,
  edited_at: null,
  pinned_at: null,
  pinned_by: null,
  reply_to: null,
} satisfies Message;
const preview = { v: 1 as const, url: 'https://a.com/x', title: 'T' };

function room() {
  const client = new QueryClient();
  client.setQueryData<History>(queryKeys.roomMessages('u', 's'), {
    pages: [[message]],
    pageParams: [null],
  });
  return { client, userId: 'u', spaceId: 's' };
}

beforeEach(() => jest.resetAllMocks());

it('attaches the card of the first link and shows it', async () => {
  const saved = { ...message, link_preview: preview };
  jest.mocked(buildPreview).mockResolvedValue(preview);
  jest.mocked(saveLinkPreview).mockResolvedValue(saved);
  const target = room();

  await attachLinkPreview(target, message);

  expect(buildPreview).toHaveBeenCalledWith('https://a.com/x');
  expect(saveLinkPreview).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }), preview);
  expect(keepMessage).toHaveBeenCalledWith(target, saved, false);
  const history = target.client.getQueryData<History>(queryKeys.roomMessages('u', 's'));
  expect(history?.pages[0][0]).toEqual(saved);
  expect(buildThread([saved], [], 'u', undefined)[0]).toMatchObject({ linkPreview: preview });
});

it('asks no website without a link, or for a message that has its card', async () => {
  await attachLinkPreview(room(), { ...message, body: 'hello' });
  await attachLinkPreview(room(), { ...message, link_preview: preview });
  expect(buildPreview).not.toHaveBeenCalled();
});

it('leaves the message as it is when there is no preview', async () => {
  jest.mocked(buildPreview).mockResolvedValue(null);
  await attachLinkPreview(room(), message);
  expect(saveLinkPreview).not.toHaveBeenCalled();
});

it('keeps the card on the phone only as long as the words', () => {
  const row = { ...message, link_preview: preview };
  expect(storable(row)?.link_preview).toEqual(preview);
  const unsent = storable({ ...row, deleted_at: '2026-12-25T10:05:00Z' });
  expect(unsent?.link_preview).toBeNull();
  expect(unsent?.body).toBeNull();
});
