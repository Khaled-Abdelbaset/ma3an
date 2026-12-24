/** MA3-11 (SM6): the pure rules of "typing" and "here now". */

/** At most one "typing" event this often: they count against the free Realtime quota. */
export const TYPING_EVERY_MS = 3000;
/** How long "typing" stays after the last event: a little longer than the gap between two. */
export const TYPING_SHOWN_MS = 4500;

/** One private channel per Room. The database policies read the Room from this name. */
export function presenceTopic(spaceId: string): string {
  return `presence:${spaceId}`;
}

export function mayAnnounceTyping(lastSentAt: number, now: number): boolean {
  return now - lastSentAt >= TYPING_EVERY_MS;
}

/** Is this person in the channel's presence state (keyed by user id)? */
export function isHere(state: Record<string, unknown>, userId: string | undefined): boolean {
  return !!userId && Array.isArray(state[userId]) && (state[userId] as unknown[]).length > 0;
}

export type PartnerState = 'typing' | 'here' | null;

export function partnerState(here: boolean, typing: boolean): PartnerState {
  return typing ? 'typing' : here ? 'here' : null;
}
