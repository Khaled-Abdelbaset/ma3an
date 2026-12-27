import { isSingleEmoji } from './emoji';
import { REACTION_GROUPS, type ReactionGroup } from './emoji-list';

export { REACTION_GROUPS, type ReactionGroup };

export const ALL_REACTIONS: readonly string[] = REACTION_GROUPS.flatMap((group) => group.emojis);

/** How many recently used ones are kept. */
export const RECENT_MAX = 24;

/** The list with `emoji` moved to the front. */
export function withRecent(recent: readonly string[], emoji: string): string[] {
  return [emoji, ...recent.filter((other) => other !== emoji)].slice(0, RECENT_MAX);
}

/** What is read back from the phone: only single emojis, each once. */
export function parseRecent(stored: string | null): string[] {
  try {
    const list: unknown = JSON.parse(stored ?? '[]');
    if (!Array.isArray(list)) return [];
    const known = list.filter(isSingleEmoji);
    return [...new Set(known)].slice(0, RECENT_MAX);
  } catch {
    return [];
  }
}
