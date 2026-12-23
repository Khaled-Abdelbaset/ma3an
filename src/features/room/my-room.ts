import type { SpaceSummary } from '@/features/spaces/types';

/** MA3-322: what the Room card at the top of home shows. */
export type MyRoom = { state: 'none' } | { state: 'waiting' | 'paired'; space: SpaceSummary };

/**
 * One Room per person: the couple space. An account from before that rule may have several; the
 * Room is then the oldest paired one (`spaces` arrives oldest first), else the oldest waiting.
 */
export function myRoom(spaces: readonly SpaceSummary[]): MyRoom {
  const couples = spaces.filter((space) => space.type === 'couple');
  const paired = couples.find((space) => space.memberCount >= 2);
  if (paired) return { state: 'paired', space: paired };
  return couples.length > 0 ? { state: 'waiting', space: couples[0] } : { state: 'none' };
}
