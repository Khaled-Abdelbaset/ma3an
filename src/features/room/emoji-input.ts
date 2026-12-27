/** Typing with the emoji tab: putting one at the cursor, and taking back what is before it. */
import { LAST_EMOJI } from '@/features/reactions/emoji';

export type Selection = { start: number; end: number };
export type Typed = { text: string; cursor: number };

/** The selection kept inside the text. */
function within(text: string, { start, end }: Selection): Selection {
  const to = Math.min(end, text.length);
  return { start: Math.min(start, to), end: to };
}

/** The text with `emoji` in place of the selection, or null when it would be too long. */
export function insertEmoji(
  text: string,
  selection: Selection,
  emoji: string,
  max: number,
): Typed | null {
  const { start, end } = within(text, selection);
  const next = text.slice(0, start) + emoji + text.slice(end);
  return next.length > max ? null : { text: next, cursor: start + emoji.length };
}

/** Backspace: the selection, or else the whole emoji or the one letter before the cursor. */
export function deleteBack(text: string, selection: Selection): Typed {
  const { start, end } = within(text, selection);
  if (start !== end) return { text: text.slice(0, start) + text.slice(end), cursor: start };
  const before = text.slice(0, start);
  const last = LAST_EMOJI.exec(before)?.[0] ?? Array.from(before).pop() ?? '';
  const cursor = start - last.length;
  return { text: text.slice(0, cursor) + text.slice(end), cursor };
}
