import { asUnsent, canUnsend, findMessage, UNSEND_WINDOW_MS } from './delete-logic';
import { buildThread } from './logic';
import type { History, Message } from './types';

const SENT = Date.parse('2026-12-23T10:00:00Z');

const message = (extra: Partial<Message> = {}): Message => ({
  id: 'm1',
  space_id: 's',
  sender_id: 'me',
  client_id: 'c1',
  kind: 'text',
  body: 'hello',
  item_id: null,
  created_at: new Date(SENT).toISOString(),
  deleted_at: null,
  edited_at: null,
  reply_to: null,
  pinned_at: null,
  pinned_by: null,
  ...extra,
});

describe('canUnsend', () => {
  it('offers it for my message inside the window only', () => {
    expect(canUnsend(message(), 'me', SENT + UNSEND_WINDOW_MS - 1)).toBe(true);
    expect(canUnsend(message(), 'me', SENT + UNSEND_WINDOW_MS)).toBe(false);
  });

  it("never offers it for the partner's message or an unsent one", () => {
    expect(canUnsend(message({ sender_id: 'partner' }), 'me', SENT)).toBe(false);
    expect(canUnsend(message({ deleted_at: new Date(SENT).toISOString() }), 'me', SENT)).toBe(
      false,
    );
  });
});

it('draws an unsent message as deleted, with no content and no tick', () => {
  const unsent = asUnsent(message({ kind: 'sticker', body: null, item_id: 'a/b' }), SENT);
  expect(unsent).toMatchObject({ body: null, item_id: null });
  const [row] = buildThread([unsent], [], 'me', undefined);
  expect(row).toMatchObject({ id: 'm1', text: null, deleted: true, tick: null });
});

it('finds a loaded message by id', () => {
  const history: History = {
    pages: [[message()], [message({ id: 'm0' })]],
    pageParams: [null, null],
  };
  expect(findMessage(history, 'm0')?.id).toBe('m0');
  expect(findMessage(history, 'nope')).toBeUndefined();
  expect(findMessage(undefined, 'm0')).toBeUndefined();
});
