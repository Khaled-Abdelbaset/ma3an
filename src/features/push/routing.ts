const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The space a tapped notification (reminder or new-habit push) should open, from its `data`.
 * Only a well-formed space id is accepted, so a malformed payload can never navigate anywhere else.
 */
export function spaceIdFromNotificationData(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const id = (data as { spaceId?: unknown }).spaceId;
  return typeof id === 'string' && UUID.test(id) ? id : null;
}

/** A tapped new-message push opens the Room of that space, not the space itself. */
export function opensRoom(data: unknown): boolean {
  return typeof data === 'object' && data !== null && (data as { room?: unknown }).room === '1';
}
