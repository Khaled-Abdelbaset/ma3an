import { translate } from '@/i18n/core';

import { buildThread } from './logic';
import type { Message } from './types';
import { needsOlder, readMark, withUnreadLine } from './unread';

const ME = 'me';
const HER = 'partner';
const at = (minute: number) => `2026-12-20T10:${String(minute).padStart(2, '0')}:00.000Z`;
const time = (minute: number) => Date.parse(at(minute));

const message = (minute: number, sender: string, extra: Partial<Message> = {}) =>
  ({
    id: `m${minute}`,
    client_id: `c${minute}`,
    sender_id: sender,
    kind: 'text',
    body: 'hi',
    item_id: null,
    created_at: at(minute),
    deleted_at: null,
    ...extra,
  }) as Message;

/** Newest first: what each row of the thread is. */
function rows(messages: Message[], mark: number, upTo: number) {
  const thread = buildThread(messages, [], ME, undefined);
  return withUnreadLine(thread, messages, ME, mark, upTo).map((item) =>
    item.type === 'unread' ? `line:${item.count}` : item.type === 'day' ? 'day' : item.id,
  );
}

describe('withUnreadLine', () => {
  const messages = [message(4, HER), message(3, ME), message(2, HER), message(1, HER)];

  it('goes above the first unread message of my partner and counts only theirs', () => {
    expect(rows(messages, time(1), time(4))).toEqual(['m4', 'm3', 'm2', 'line:2', 'm1', 'day']);
  });

  it('goes under the day label when everything is unread', () => {
    expect(rows(messages, 0, time(4))).toEqual(['m4', 'm3', 'm2', 'm1', 'line:3', 'day']);
  });

  it('is not there when all is read', () => {
    expect(rows(messages, time(4), time(4))).not.toContain('line:0');
    expect(rows(messages, time(4), time(4))).toHaveLength(5);
  });

  it('leaves out what arrived after the chat was opened', () => {
    expect(rows(messages, time(1), time(2))).toContain('line:1');
    expect(rows(messages, time(2), time(2))).toHaveLength(5);
  });

  it('does not count unsent messages or old ping rows', () => {
    const some = [
      message(3, HER, { deleted_at: at(3) }),
      message(2, HER, { kind: 'ping' }),
      message(1, HER),
    ];
    expect(rows(some, 0, time(3))).toEqual(['m3', 'm1', 'line:1', 'day']);
  });
});

describe('readMark', () => {
  it('takes the later of the server and the phone', () => {
    expect(readMark(at(2), at(3))).toBe(time(3));
    expect(readMark(at(3), at(2))).toBe(time(3));
    expect(readMark(null, at(2))).toBe(time(2));
  });

  it('uses the phone when the server cannot be asked, else says it does not know', () => {
    expect(readMark(undefined, at(2))).toBe(time(2));
    expect(readMark(undefined, null)).toBeNull();
  });

  it('is the beginning when nothing was ever read', () => {
    expect(readMark(null, null)).toBe(0);
  });
});

describe('needsOlder', () => {
  it('asks for more until a message at or before the mark is held', () => {
    expect(needsOlder([message(3, HER), message(2, HER)], time(1))).toBe(true);
    expect(needsOlder([message(3, HER), message(1, HER)], time(1))).toBe(false);
    expect(needsOlder([], 0)).toBe(false);
  });
});

it('words the line for every count', () => {
  const line = (count: number) => translate('ar', 'room.unreadLine', { count });
  expect([1, 2, 3, 11].map(line)).toEqual([
    'رسالة جديدة',
    'رسالتين جداد',
    '٣ رسايل جديدة',
    '١١ رسالة جديدة',
  ]);
  expect(translate('en', 'room.unreadLine', { count: 3 })).toBe('3 new messages');
});
