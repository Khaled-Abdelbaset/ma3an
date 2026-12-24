import type { Message } from '../types';
import {
  SWIPE_MAX,
  canPin,
  crossing,
  isReplySwipe,
  missingQuoteIds,
  quoteOf,
  swipeTravel,
  visiblePins,
} from './logic';

function message(over: Partial<Message> = {}): Message {
  return {
    id: 'm1',
    space_id: 's',
    sender_id: 'u',
    client_id: 'c',
    kind: 'text',
    body: 'hello',
    item_id: null,
    created_at: '2026-12-24T10:00:00Z',
    deleted_at: null,
    edited_at: null,
    reply_to: null,
    pinned_at: null,
    pinned_by: null,
    ...over,
  };
}

describe('swipe to reply', () => {
  it('goes left to right in both languages', () => {
    for (const rtl of [false, true]) {
      expect(swipeTravel(30, rtl)).toBe(30);
      expect(swipeTravel(500, rtl)).toBe(SWIPE_MAX);
    }
  });

  it('also takes right to left in Arabic only', () => {
    expect(swipeTravel(-30, true)).toBe(-30);
    expect(swipeTravel(-500, true)).toBe(-SWIPE_MAX);
    expect(swipeTravel(-30, false)).toBe(0);
  });

  it('starts on a sideways drag, not on a scroll or a still finger', () => {
    expect(isReplySwipe(20, 2, false)).toBe(true);
    expect(isReplySwipe(-20, 2, true)).toBe(true);
    expect(isReplySwipe(20, 30, false)).toBe(false);
    expect(isReplySwipe(4, 0, false)).toBe(false);
  });
});

describe('quoteOf', () => {
  it('shows the text of the quoted message', () => {
    expect(quoteOf(message())).toEqual({ kind: 'text', text: 'hello' });
  });

  it('shows nothing of an unsent or unreadable message', () => {
    expect(quoteOf(message({ deleted_at: '2026-12-24T10:01:00Z' }))).toEqual({ kind: 'deleted' });
    expect(quoteOf(undefined)).toEqual({ kind: 'unavailable' });
  });

  it('only names a kind it does not know', () => {
    expect(quoteOf(message({ kind: 'secret', body: null }))).toEqual({ kind: 'other' });
  });

  it('says whether a photo, a voice note or a sound is quoted', () => {
    for (const kind of ['photo', 'voice', 'sound']) {
      const quoted = message({ kind, body: null, item_id: 'x' });
      expect(quoteOf(quoted)).toEqual({ kind: 'media', media: kind });
    }
  });
});

describe('pins', () => {
  it('cannot pin an unsent, ping or secret message', () => {
    expect(canPin(message())).toBe(true);
    expect(canPin(message({ deleted_at: '2026-12-24T10:01:00Z' }))).toBe(false);
    expect(canPin(message({ kind: 'ping' }))).toBe(false);
    expect(canPin(message({ kind: 'secret' }))).toBe(false);
  });

  it('lists the newest pin first and leaves out unpinned, unsent and hidden ones', () => {
    const rows = [
      message({ id: 'old', pinned_at: '2026-12-24T11:00:00Z' }),
      message({ id: 'new', pinned_at: '2026-12-24T12:00:00Z' }),
      message({ id: 'off' }),
      message({ id: 'gone', pinned_at: '2026-12-24T13:00:00Z', deleted_at: 'x' }),
      message({ id: 'hidden', pinned_at: '2026-12-24T13:00:00Z' }),
    ];
    expect(visiblePins(rows, ['hidden']).map((m) => m.id)).toEqual(['new', 'old']);
  });
});

it('asks only for quoted messages that are not loaded', () => {
  const rows = [
    message({ id: 'a', reply_to: 'z' }),
    message({ id: 'b', reply_to: 'a' }),
    message({ id: 'c', reply_to: 'z' }),
    message({ id: 'd', reply_to: 'y', deleted_at: 'x' }),
  ];
  expect(missingQuoteIds(rows)).toEqual(['z']);
});

it('ticks once each time a swipe passes the threshold', () => {
  const threshold = crossing();
  expect([false, true, true, false, true].map((past) => threshold.crossed(past))).toEqual([
    false,
    true,
    false,
    false,
    true,
  ]);
});
