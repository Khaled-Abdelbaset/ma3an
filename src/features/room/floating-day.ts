import { toLocalDateString } from '@/lib/date';

import type { ThreadItem } from './logic';

/**
 * The day of what is at the top of the screen. The chat is drawn upside down (an inverted list),
 * so the row at the top is the visible one with the highest index.
 */
export function dayOfTop(
  visible: readonly { item: ThreadItem; index?: number | null }[],
): string | null {
  let top: { item: ThreadItem; index: number } | null = null;
  for (const { item, index } of visible) {
    if (index != null && (!top || index > top.index)) top = { item, index };
  }
  if (!top) return null;
  return top.item.type === 'day' ? top.item.day : toLocalDateString(new Date(top.item.createdAt));
}
