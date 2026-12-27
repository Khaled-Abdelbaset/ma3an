import type { Database } from '@/types/database';

export type Reaction = Omit<
  Database['public']['Tables']['reactions']['Row'],
  'sealed' | 'epoch'
> & {
  sealed?: string | null;
  epoch?: number | null;
};

/** What can be reacted to. A new kind also goes into the check of the reactions table. */
export type TargetType = 'message' | 'status';
export type Target = { type: TargetType; id: string };

/** The set offered; set_reaction() refuses anything else. */
export const EMOJIS = ['❤️', '😂', '😮', '😢', '👍', '🎉'] as const;

export type TargetReactions = { mine: string | null; theirs: string | null };

export const NO_REACTIONS: TargetReactions = { mine: null, theirs: null };

export function targetKey(target: Target): string {
  return `${target.type}:${target.id}`;
}

/** What each target carries now. A removed reaction (null emoji) is left out. */
export function byTarget(rows: Reaction[], userId: string): Map<string, TargetReactions> {
  const map = new Map<string, TargetReactions>();
  for (const row of rows) {
    if (!row.emoji) continue;
    const key = targetKey({ type: row.target_type as TargetType, id: row.target_id });
    const found = map.get(key) ?? { ...NO_REACTIONS };
    if (row.user_id === userId) found.mine = row.emoji;
    else found.theirs = row.emoji;
    map.set(key, found);
  }
  return map;
}

/** What tapping `picked` sends: the same one again takes it back. */
export function toggled(mine: string | null, picked: string): string | null {
  return mine === picked ? null : picked;
}

/** One floating animation: `id` counts them, so each pick starts its own. */
export type Burst = { id: number; emoji: string };

/** What floats up after `picked`: that emoji. Taking a reaction back starts nothing new. */
export function nextBurst(burst: Burst | null, mine: string | null, picked: string): Burst | null {
  const emoji = toggled(mine, picked);
  return emoji === null ? burst : { id: (burst?.id ?? 0) + 1, emoji };
}

/** The cache with my reaction set, before the server answers. */
export function withMine(
  rows: Reaction[],
  userId: string,
  spaceId: string,
  target: Target,
  emoji: string | null,
  now: string,
): Reaction[] {
  const others = rows.filter(
    (r) => !(r.user_id === userId && r.target_type === target.type && r.target_id === target.id),
  );
  if (emoji === null) return others;
  const mine: Reaction = {
    id: `pending-${targetKey(target)}`,
    space_id: spaceId,
    user_id: userId,
    target_type: target.type,
    target_id: target.id,
    emoji,
    created_at: now,
    updated_at: now,
    pushed_at: null,
  };
  return [mine, ...others];
}

/** How many reactions there are, and each emoji once with its number; my partner's comes first. */
export function tally({ mine, theirs }: TargetReactions) {
  const all = [theirs, mine].filter((emoji): emoji is string => emoji !== null);
  const emojis = [...new Set(all)].map((emoji) => ({
    emoji,
    count: all.filter((other) => other === emoji).length,
  }));
  return { total: all.length, emojis };
}
