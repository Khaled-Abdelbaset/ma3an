/** MA3-11 (SM6), V7-6: the pure rules of "online", "typing" and "recording". */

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

/** Is one of this person's connections recording a voice message? */
export function isRecording(state: Record<string, unknown>, userId: string): boolean {
  if (!isHere(state, userId)) return false;
  return (state[userId] as { recording?: unknown }[]).some((meta) => meta.recording === true);
}

export type PartnerState = 'recording' | 'typing' | 'online' | null;

export function partnerState(online: boolean, typing: boolean, recording: boolean): PartnerState {
  return recording ? 'recording' : typing ? 'typing' : online ? 'online' : null;
}
