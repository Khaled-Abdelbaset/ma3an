import {
  allMessages,
  buildThread,
  newClientId,
  nextCursor,
  PAGE_SIZE,
  tickOf,
  withMessage,
} from './logic';
import type { History, Message, Outgoing, Receipt } from './types';

const ME = 'me';

function message(id: string, at: string, extra: Partial<Message> = {}): Message {
  return {
    id,
    space_id: 's',
    sender_id: 'partner',
    client_id: `c-${id}`,
    kind: 'text',
    body: `text ${id}`,
    item_id: null,
    created_at: at,
    deleted_at: null,
    edited_at: null,
    reply_to: null,
    pinned_at: null,
    pinned_by: null,
    ...extra,
  };
}

const history = (...pages: Message[][]): History => ({ pages, pageParams: pages.map(() => null) });

const receipt = (delivered: string | null, read: string | null): Receipt => ({
  space_id: 's',
  user_id: 'partner',
  delivered_at: delivered,
  read_at: read,
  updated_at: '2026-12-23T10:00:00+00:00',
});

const T1 = '2026-12-22T10:00:00+00:00';
const T2 = '2026-12-23T10:00:00+00:00';
const T3 = '2026-12-23T10:00:01+00:00';

describe('newClientId', () => {
  it('has the shape of a version 4 UUID', () => {
    expect(newClientId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(newClientId()).not.toBe(newClientId());
  });
});

describe('history', () => {
  it('pages further only after a full page, from its oldest message', () => {
    expect(nextCursor([message('a', T1)])).toBeUndefined();
    const full = Array.from({ length: PAGE_SIZE }, (_, i) => message(`m${i}`, T2));
    expect(nextCursor(full)).toEqual({ createdAt: T2, id: `m${PAGE_SIZE - 1}` });
  });

  it('keeps each message once, newest first', () => {
    const list = allMessages(history([message('b', T2), message('a', T1)], [message('a', T1)]));
    expect(list.map((m) => m.id)).toEqual(['b', 'a']);
  });

  it('adds a new message to the newest page and replaces a loaded one', () => {
    const start = history([message('a', T1)]);
    const added = withMessage(start, message('b', T2), true);
    expect(added.pages[0].map((m) => m.id)).toEqual(['b', 'a']);
    const changed = withMessage(added, message('a', T1, { body: null, deleted_at: T3 }), false);
    expect(changed.pages[0][1].deleted_at).toBe(T3);
    expect(withMessage(start, message('old', T1), false)).toBe(start);
  });
});

describe('tickOf', () => {
  it('goes from sent to delivered to read', () => {
    expect(tickOf(T2, undefined)).toBe('sent');
    expect(tickOf(T2, receipt(T1, null))).toBe('sent');
    expect(tickOf(T2, receipt(T2, T1))).toBe('delivered');
    expect(tickOf(T2, receipt(T3, T3))).toBe('read');
  });
});

describe('buildThread', () => {
  const pending = (clientId: string, status: Outgoing['status'] = 'sending'): Outgoing => ({
    clientId,
    body: clientId,
    createdAt: T3,
    status,
    error: null,
  });
  const keys = (items: ReturnType<typeof buildThread>) => items.map((i) => i.key);

  it('lists unconfirmed messages first (newest first) and labels each day once', () => {
    const thread = buildThread(
      [message('b', T2), message('a', T1)],
      [pending('x', 'failed'), pending('y')],
      ME,
      undefined,
    );
    expect(keys(thread)).toEqual([
      'mine-y',
      'mine-x',
      'b',
      expect.stringMatching(/^day-/),
      'a',
      expect.stringMatching(/^day-/),
    ]);
  });

  it('drops a pending message once the server has it, under the same key', () => {
    const mine = message('s1', T3, { sender_id: ME, client_id: 'x' });
    const thread = buildThread([mine], [pending('x')], ME, receipt(T3, null));
    expect(keys(thread).filter((k) => k === 'mine-x')).toHaveLength(1);
    expect(thread[0]).toMatchObject({ mine: true, tick: 'delivered' });
  });

  it('marks a status sticker, and not one that was unsent', () => {
    const thread = buildThread(
      [
        message('u', T3, { kind: 'status', body: null, deleted_at: T3 }),
        message('p', T2, { kind: 'status', body: null, item_id: 'love' }),
      ],
      [],
      ME,
      undefined,
    );
    expect(thread[0]).not.toHaveProperty('status');
    expect(thread[1]).toMatchObject({ status: { presetId: 'love', body: null } });
  });

  it('shows no text for a deleted or a not yet supported message', () => {
    const thread = buildThread(
      [message('d', T3, { body: null, deleted_at: T3 }), message('s', T2, { kind: 'sticker' })],
      [],
      ME,
      undefined,
    );
    expect(thread[0]).toMatchObject({ text: null, deleted: true, tick: null });
    expect(thread[1]).toMatchObject({ text: null, deleted: false });
  });
});

describe('buildThread with old ping rows', () => {
  const ping = {
    id: 'p1',
    space_id: 's',
    sender_id: 'them',
    client_id: 'c1',
    kind: 'ping',
    body: null,
    item_id: 'thinking',
    created_at: '2026-12-23T10:00:00Z',
    deleted_at: null,
    edited_at: null,
    reply_to: null,
    pinned_at: null,
    pinned_by: null,
  };

  it('leaves a ping out of the thread, deleted or not', () => {
    const deleted = { ...ping, id: 'p2', item_id: null, deleted_at: '2026-12-23T10:01:00Z' };
    expect(buildThread([ping, deleted], [], 'me', undefined)).toEqual([]);
  });

  it('gives no day label to a day that only had pings', () => {
    const text = message('a', T1);
    const later = { ...ping, created_at: T2 };
    expect(buildThread([later, text], [], 'me', undefined).map((row) => row.type)).toEqual([
      'message',
      'day',
    ]);
  });
});

it('carries what a message answers into its row, unless it was unsent (MA3-11)', () => {
  const rows = [
    message('b', T2, { reply_to: 'a' }),
    message('a', T1, { reply_to: 'z', deleted_at: T2 }),
  ];
  const [second, first] = buildThread(rows, [], ME, undefined).filter((i) => i.type === 'message');
  expect(second).toMatchObject({ replyTo: 'a' });
  expect(first).not.toHaveProperty('replyTo');
});

describe('buildThread with a secret message', () => {
  const row: Message = {
    id: 'm1',
    space_id: 's',
    sender_id: 'partner',
    client_id: 'c1',
    kind: 'secret',
    body: null,
    item_id: 'timer-5',
    created_at: '2026-12-24T10:00:00.000Z',
    deleted_at: null,
    edited_at: null,
    reply_to: null,
    pinned_at: null,
    pinned_by: null,
  };

  it('carries the mode and no words', () => {
    const [first] = buildThread([row], [], 'me', undefined);
    expect(first).toMatchObject({ type: 'message', secret: 'timer-5', text: null });
  });

  it('reads as deleted once unsent', () => {
    const unsent = { ...row, item_id: null, deleted_at: '2026-12-24T10:01:00.000Z' };
    const [first] = buildThread([unsent], [], 'me', undefined);
    expect(first).toMatchObject({ deleted: true });
    expect(first).not.toHaveProperty('secret');
  });
});
