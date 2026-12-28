const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A well-formed id under `key`, so a malformed payload can never navigate anywhere else. */
function idFrom(data: unknown, key: 'spaceId' | 'secret' | 'arrival'): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const id = (data as Record<string, unknown>)[key];
  return typeof id === 'string' && UUID.test(id) ? id : null;
}

/** The space a tapped notification (reminder or new-habit push) should open, from its `data`. */
export function spaceIdFromNotificationData(data: unknown): string | null {
  return idFrom(data, 'spaceId');
}

/**
 * The screen of that space a tapped push opens (MA3-322): a message opens the Room chat, a ping
 * or a secret message the Room home (the board), a special-date reminder the dates, anything about the monthly sit-down the sit-down, about the year-end the year-end, an arrived
 * scheduled message its Received tab (never the chat), anything else the space.
 */
export function notificationPath(data: unknown) {
  const { room, ping, date, scheduled, secret, sitdown, yearend, midnight } = (
    typeof data === 'object' && data !== null ? data : {}
  ) as {
    room?: unknown;
    ping?: unknown;
    date?: unknown;
    scheduled?: unknown;
    secret?: unknown;
    sitdown?: unknown;
    yearend?: unknown;
    midnight?: unknown;
  };
  if (room !== '1') return '/spaces/[id]' as const;
  if (date === '1') return '/spaces/[id]/room-dates' as const;
  if (sitdown === '1') return '/spaces/[id]/room-sitdown' as const;
  if (yearend === '1')
    return midnight === '1'
      ? ('/spaces/[id]/room-year-midnight' as const)
      : ('/spaces/[id]/room-yearend' as const);
  if (scheduled === '1') return '/spaces/[id]/room-scheduled' as const;
  return ping === '1' || secret !== undefined
    ? ('/spaces/[id]/room' as const)
    : ('/spaces/[id]/room-chat' as const);
}

/**
 * The route params of that screen. A secret's id makes the Room home open it as a pop-up, and
 * `open` does the same for a scheduled message: its id, or 'new' for a push that carries none.
 */
export function notificationParams(data: unknown, spaceId: string) {
  const path = notificationPath(data);
  if (path === '/spaces/[id]/room-year-midnight') {
    const year = (data as { year?: unknown }).year;
    return typeof year === 'string' && /^\d{4}$/.test(year)
      ? { id: spaceId, year }
      : { id: spaceId };
  }
  if (path === '/spaces/[id]/room-scheduled')
    return { id: spaceId, tab: 'received', open: idFrom(data, 'arrival') ?? 'new' };
  const secret = path === '/spaces/[id]/room' ? idFrom(data, 'secret') : null;
  return secret ? { id: spaceId, secret } : { id: spaceId };
}
