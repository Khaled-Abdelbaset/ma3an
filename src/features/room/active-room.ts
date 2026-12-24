/** The room on screen right now, so its own notification banner can be held back. */
let open: string | null = null;

export function setOpenRoom(spaceId: string | null) {
  open = spaceId;
}

/** Is this notification about the chat the person is looking at? */
export function isForOpenRoom(data: unknown): boolean {
  if (open === null || typeof data !== 'object' || data === null) return false;
  const { spaceId, room, ping, date, scheduled } = data as {
    spaceId?: unknown;
    room?: unknown;
    ping?: unknown;
    date?: unknown;
    scheduled?: unknown;
  };
  // A ping is its vibration (MA3-183): it comes through even while the chat is open.
  // A special day's reminder and a scheduled message are not in the chat, so they show too.
  return room === '1' && ping !== '1' && date !== '1' && scheduled !== '1' && spaceId === open;
}
