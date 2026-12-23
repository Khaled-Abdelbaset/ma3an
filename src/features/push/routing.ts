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

/**
 * The screen of that space a tapped push opens (MA3-322): a message opens the Room chat, a ping
 * opens the Room home (the board), anything else the space.
 */
export function notificationPath(data: unknown) {
  const { room, ping } = (typeof data === 'object' && data !== null ? data : {}) as {
    room?: unknown;
    ping?: unknown;
  };
  if (room !== '1') return '/spaces/[id]' as const;
  return ping === '1' ? ('/spaces/[id]/room' as const) : ('/spaces/[id]/room-chat' as const);
}
