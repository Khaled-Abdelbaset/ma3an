/** The room on screen right now, so its own notification banner can be held back. */
let open: string | null = null;
/** The screens showing the secret mark or list (the Room home and the secrets), by room. */
const showingSecrets: string[] = [];

export function setOpenRoom(spaceId: string | null) {
  open = spaceId;
}

/**
 * This screen shows a new secret by itself, so its banner must not come down over the drawing.
 * Returns what to call when the screen is left.
 */
export function showSecretsOf(spaceId: string): () => void {
  showingSecrets.push(spaceId);
  let left = false;
  return () => {
    if (left) return;
    left = true;
    showingSecrets.splice(showingSecrets.indexOf(spaceId), 1);
  };
}

/** Is this notification about what the person is looking at? */
export function isForOpenRoom(data: unknown): boolean {
  if (typeof data !== 'object' || data === null) return false;
  const { spaceId, room, ping, date, scheduled, secret } = data as {
    spaceId?: unknown;
    room?: unknown;
    ping?: unknown;
    date?: unknown;
    scheduled?: unknown;
    secret?: unknown;
  };
  if (room !== '1' || typeof spaceId !== 'string') return false;
  if (secret !== undefined) return showingSecrets.includes(spaceId);
  // A ping is its vibration (MA3-183): it comes through even while the chat is open.
  // A special day's reminder and a scheduled message are not in the chat, so they show too.
  return ping !== '1' && date !== '1' && scheduled !== '1' && spaceId === open;
}
