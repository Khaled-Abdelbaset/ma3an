import { newClientId } from '@/features/room/logic';

/**
 * Open requests whose words never reached the screen, by secret. Shared by the Room home and the
 * secrets screen, so an answer lost in one can be asked for again in the other. Memory only: a
 * restarted app cannot open it again.
 */
const pending = new Map<string, string>();

/** The id this app opens that secret with: the same one until its words were shown. */
export function openIdOf(secretId: string): string {
  const known = pending.get(secretId);
  if (known) return known;
  const openId = newClientId();
  pending.set(secretId, openId);
  return openId;
}

export function isUnshown(secretId: string): boolean {
  return pending.has(secretId);
}

/** The words reached the screen, or are gone: never ask again. */
export function forgetOpening(secretId: string): void {
  pending.delete(secretId);
}
