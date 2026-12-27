import { canUnsend } from '../delete-logic';
import { canPin } from '../reply/logic';
import type { Message } from '../types';

/** In the order the bar shows them. */
export const ACTIONS = ['reply', 'copy', 'edit', 'info', 'star', 'pin', 'delete'] as const;
export type Action = (typeof ACTIONS)[number];

/** The server's limit (`edit_message`), the same as unsend's. Here only to decide what to offer. */
export const EDIT_WINDOW_MS = 15 * 60 * 1000;

export function canEdit(message: Message, myId: string, now: number): boolean {
  return (
    message.sender_id === myId &&
    message.kind === 'text' &&
    message.deleted_at === null &&
    !message.unreadable &&
    now - Date.parse(message.created_at) < EDIT_WINDOW_MS
  );
}

/** What applies to this message and to me. "Pin" and "star" also stand for taking it back. */
export function actionsFor(message: Message, myId: string, now: number): Action[] {
  const live = message.deleted_at === null;
  const applies: Record<Action, boolean> = {
    reply: live,
    copy: live && !!message.body,
    edit: canEdit(message, myId, now),
    info: live && message.sender_id === myId,
    // The same messages that can be kept for both can be kept for me.
    star: canPin(message) && message.kind !== 'status',
    pin: canPin(message),
    delete: true,
  };
  return ACTIONS.filter((action) => applies[action]);
}

/** Any message still there, mine or my partner's. */
export function canReact(message: Message): boolean {
  return message.deleted_at === null;
}

/** "Delete for everyone" is offered beside "delete for me" under the same rule as unsend. */
export const canDeleteForEveryone = canUnsend;

/** The least used go under "more" first. */
const KEEP_FIRST: Action[] = ['reply', 'delete', 'edit', 'copy', 'star', 'pin', 'info'];

/**
 * Which actions fit in a bar `width` wide next to the close button, each with a full `target` to
 * touch. When they do not all fit, one place goes to "more".
 */
export function splitActions(
  actions: Action[],
  width: number,
  target: number,
): { shown: Action[]; more: Action[] } {
  const places = Math.max(1, Math.floor(width / target) - 1);
  if (actions.length <= places) return { shown: actions, more: [] };
  const keep = new Set(KEEP_FIRST.filter((a) => actions.includes(a)).slice(0, places - 1));
  return {
    shown: actions.filter((a) => keep.has(a)),
    more: actions.filter((a) => !keep.has(a)),
  };
}

/**
 * Where the reaction row goes, as the distance from the top of the visible chat: above the
 * message, else below it, else (a message taller than the screen) at the top, over it. Null when
 * the message has been scrolled out of sight.
 */
export function placeReactions({
  top,
  height,
  area,
  bar,
  gap,
}: {
  /** The message's top, from the top of the visible chat; negative when scrolled past it. */
  top: number;
  height: number;
  /** The height of the visible chat: under the header, above the composer and the keyboard. */
  area: number;
  bar: number;
  gap: number;
}): number | null {
  if (area <= 0 || top + height <= 0 || top >= area) return null;
  const above = top - gap - bar;
  if (above >= 0) return above;
  const below = top + height + gap;
  if (below + bar <= area) return below;
  return 0;
}

/** A point of the chat's area: `start` is from its right edge in right-to-left. */
export type Origin = { start: number; top: number };

/** The middle of the reaction chips, inside the chat's area. Both are measured in the window. */
export function burstOrigin(
  chip: { x: number; y: number; width: number; height: number },
  area: { x: number; y: number; width: number },
  rtl: boolean,
): Origin {
  const left = chip.x + chip.width / 2 - area.x;
  return { start: rtl ? area.width - left : left, top: chip.y + chip.height / 2 - area.y };
}
