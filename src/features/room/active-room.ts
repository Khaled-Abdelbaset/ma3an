/** The room on screen right now, so its own notification banner can be held back. */
let open: string | null = null;

export function setOpenRoom(spaceId: string | null) {
  open = spaceId;
}

/** Is this notification about the chat the person is looking at? */
export function isForOpenRoom(data: unknown): boolean {
  if (open === null || typeof data !== 'object' || data === null) return false;
  const { spaceId, room } = data as { spaceId?: unknown; room?: unknown };
  return room === '1' && spaceId === open;
}
