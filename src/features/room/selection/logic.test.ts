import type { Message } from '../types';
import {
  EDIT_WINDOW_MS,
  actionsFor,
  burstOrigin,
  canDeleteForEveryone,
  canEdit,
  canReact,
  placeReactions,
  splitActions,
} from './logic';

const SENT = Date.parse('2026-12-24T10:00:00Z');
const soon = SENT + 60_000;
const late = SENT + EDIT_WINDOW_MS;

const text: Message = {
  id: 'm',
  space_id: 's',
  sender_id: 'me',
  client_id: 'c',
  kind: 'text',
  body: 'hello',
  item_id: null,
  created_at: new Date(SENT).toISOString(),
  deleted_at: null,
  edited_at: null,
  reply_to: null,
  pinned_at: null,
  pinned_by: null,
};
const theirs = { ...text, sender_id: 'you' };
const deleted = { ...text, body: null, deleted_at: text.created_at };
const sticker = { ...text, kind: 'sticker', body: null, item_id: 'noto/2764' };

describe('actionsFor', () => {
  it('offers everything on my fresh text', () => {
    expect(actionsFor(text, 'me', soon)).toEqual([
      'reply',
      'copy',
      'edit',
      'info',
      'star',
      'pin',
      'delete',
    ]);
  });
  it('stops offering edit after 15 minutes', () => {
    expect(actionsFor(text, 'me', late)).not.toContain('edit');
  });
  it("offers neither edit nor info on my partner's", () => {
    expect(actionsFor(theirs, 'me', soon)).toEqual(['reply', 'copy', 'star', 'pin', 'delete']);
  });
  it('has nothing to copy or edit on a sticker', () => {
    expect(actionsFor(sticker, 'me', soon)).toEqual(['reply', 'info', 'star', 'pin', 'delete']);
  });
  it('can only delete a deleted message', () => {
    expect(actionsFor(deleted, 'me', soon)).toEqual(['delete']);
  });
  it('does not pin a secret message', () => {
    const secret = { ...text, kind: 'secret', body: null, item_id: 'once' };
    expect(actionsFor(secret, 'me', soon)).toEqual(['reply', 'info', 'delete']);
  });
});

describe('edit window', () => {
  it('is mine, text, not deleted and under 15 minutes old', () => {
    expect(canEdit(text, 'me', late - 1)).toBe(true);
    expect(canEdit(text, 'me', late)).toBe(false);
    expect(canEdit(theirs, 'me', soon)).toBe(false);
    expect(canEdit(sticker, 'me', soon)).toBe(false);
    expect(canEdit(deleted, 'me', soon)).toBe(false);
  });
  it('matches "delete for everyone"', () => {
    expect(canDeleteForEveryone(text, 'me', late - 1)).toBe(true);
    expect(canDeleteForEveryone(text, 'me', late)).toBe(false);
  });
});

it('reacts to any live message, mine too', () => {
  expect(canReact(theirs)).toBe(true);
  expect(canReact(text)).toBe(true);
  expect(canReact(deleted)).toBe(false);
});

describe('splitActions', () => {
  const all = actionsFor(text, 'me', soon);
  it('puts info and pin under "more" on a 360 dp phone', () => {
    expect(splitActions(all, 352, 48)).toEqual({
      shown: ['reply', 'copy', 'edit', 'star', 'delete'],
      more: ['info', 'pin'],
    });
  });
  it('shows all seven where there is room', () => {
    expect(splitActions(all, 400, 48)).toEqual({ shown: all, more: [] });
  });
  it('moves the least used under "more" when narrower', () => {
    expect(splitActions(all, 312, 48)).toEqual({
      shown: ['reply', 'copy', 'edit', 'delete'],
      more: ['info', 'star', 'pin'],
    });
  });
  it('never loses one', () => {
    for (let width = 0; width <= 400; width += 8) {
      const { shown, more } = splitActions(all, width, 48);
      expect([...shown, ...more].sort()).toEqual([...all].sort());
    }
  });
});

describe('placeReactions', () => {
  const place = (top: number, height: number, area = 600) =>
    placeReactions({ top, height, area, bar: 56, gap: 4 });

  it('goes above the message when there is room', () => expect(place(300, 80)).toBe(240));
  it('goes below a message at the top', () => expect(place(10, 80)).toBe(94));
  it('goes to the top over a very tall message', () => expect(place(-50, 700)).toBe(0));
  it('stays on screen for a message partly under the composer', () => {
    expect(place(590, 100)).toBe(530);
    expect(place(599, 100)).toBe(539);
  });
  it('is hidden once the message is out of sight', () => {
    expect(place(-200, 80)).toBeNull();
    expect(place(600, 80)).toBeNull();
    expect(place(100, 80, 0)).toBeNull();
  });
});

describe('where a reaction bursts from', () => {
  const chip = { x: 300, y: 500, width: 40, height: 30 };
  const area = { x: 10, y: 100, width: 400 };

  it('is the middle of the chip, inside the chat', () => {
    expect(burstOrigin(chip, area, false)).toEqual({ start: 310, top: 415 });
  });

  it('is counted from the right in right-to-left', () => {
    expect(burstOrigin(chip, area, true)).toEqual({ start: 90, top: 415 });
  });
});
