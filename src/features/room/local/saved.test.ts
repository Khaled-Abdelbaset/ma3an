import { supabase } from '@/lib/supabase';

import { buildThread, keepContent } from '../logic';
import type { Message } from '../types';
import { roomStore } from './index';
import { settle } from './saved';

jest.mock('@/lib/supabase', () => ({ supabase: { rpc: jest.fn(), from: jest.fn() } }));
jest.mock('../stickers/photo-api', () => ({ openStickers: jest.fn() }));
jest.mock('../sounds/api', () => ({ openSounds: jest.fn(async (rows) => rows) }));
jest.mock('../scheduled/api', () => ({
  loadDelivered: jest.fn(),
  openRows: jest.fn(async (rows) => rows),
}));
/** Which messages the pretend phone has the files of. */
const mockFiles = new Set<string>();
jest.mock('./media', () => ({
  keepFiles: jest.fn(),
  keepSound: jest.fn(),
  keepSticker: jest.fn(),
  hasFiles: jest.fn(async (_scope, m) => m.kind === 'text' || mockFiles.has(m.id)),
}));
jest.mock('./sync', () => ({ fillHistory: jest.fn(async () => true) }));
jest.mock('./index', () => {
  const { memoryStore } = jest.requireActual('./test-db');
  return { roomStore: memoryStore().store };
});

const me = { userId: 'me', spaceId: 'room' };

/** A query that answers with no rows, however it is narrowed. */
function empty() {
  const answer = Promise.resolve({ data: [], error: null });
  const query: Record<string, unknown> = { then: answer.then.bind(answer) };
  for (const step of ['select', 'eq', 'is', 'order', 'range', 'limit', 'in']) {
    query[step] = () => query;
  }
  return query;
}

function message(id: string, extra: Partial<Message> = {}): Message {
  return {
    id,
    space_id: 'room',
    sender_id: 'them',
    client_id: id,
    kind: 'text',
    body: 'words',
    item_id: null,
    created_at: '2026-12-25T10:00:00Z',
    deleted_at: null,
    edited_at: null,
    removed_at: null,
    expired_at: null,
    pinned_at: null,
    pinned_by: null,
    reply_to: null,
    ...extra,
  };
}

const rpc = jest.mocked(supabase.rpc);
const marked = () =>
  rpc.mock.calls
    .filter(([name]) => name === 'confirm_saved')
    .flatMap(([, args]) => (args as { p_ids: string[] }).p_ids);
const history = () =>
  rpc.mock.calls.filter(([name]) => name === 'confirm_history_saved').map(([, args]) => args);

beforeEach(async () => {
  jest.clearAllMocks();
  mockFiles.clear();
  rpc.mockResolvedValue({ data: 1, error: null } as never);
  jest.mocked(supabase.from).mockImplementation(empty as never);
  await roomStore.wipe();
  await roomStore.setOwner('me');
});

const save = (...rows: Message[]) => roomStore.saveMessages(me, rows, roomStore.epoch());

it('tells the server only about what is all here, once, and again after an edit', async () => {
  const photo = message('photo', { kind: 'photo', body: null, item_id: 'p1' });
  await save(
    message('text'),
    photo,
    message('mine', { sender_id: 'me' }),
    message('closed', { body: null, unreadable: true }),
  );
  await settle(me);
  expect(marked()).toEqual(['text']);

  rpc.mockClear();
  mockFiles.add('photo');
  await settle(me);
  expect(marked()).toEqual(['photo']);

  rpc.mockClear();
  await save(message('text'));
  await settle(me);
  expect(marked()).toEqual([]);

  await save(message('text', { body: 'edited', rev: 2 }));
  await settle(me);
  expect(marked()).toEqual(['text']);
});

it('does not say the history is here while a file is still to come', async () => {
  await save(message('voice', { kind: 'voice', body: null, item_id: 'v1' }));
  jest.mocked(supabase.from).mockImplementation((table) => {
    if (table !== 'room_media') return empty() as never;
    const query = empty();
    const still = Promise.resolve({ data: [{ id: 'v1' }], error: null });
    query.then = still.then.bind(still);
    return query as never;
  });
  await settle(me);
  expect(history()).toEqual([]);
});

it('says so once everything is here, counting what cannot be opened', async () => {
  await save(message('text'), message('closed', { body: null, unreadable: true }));
  await settle(me);
  expect(history()).toEqual([{ p_space: 'room', p_missing: 1 }]);
});

it('keeps the words of a message the server emptied, and offers to send mine again', () => {
  const removed = message('m', { body: null, removed_at: '2027-02-01T00:00:00Z' });
  expect(keepContent(message('m'), removed).body).toBe('words');

  const lost = { sender_id: 'me', expired_at: '2027-02-01T00:00:00Z' };
  const [mine] = buildThread([message('m', lost)], [], 'me', undefined);
  expect(mine).toMatchObject({ tick: 'failed', expired: true, text: 'words' });
  const [theirs] = buildThread([removed], [], 'me', undefined);
  expect(theirs).toMatchObject({ gone: true, text: null });
});
