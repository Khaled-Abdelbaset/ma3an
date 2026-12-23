/**
 * MA3-322 (ROOM_PLAN §9): the Room asks on every entry. An answer is good for one visit, held in
 * memory only. The visit ends when no Room screen is the one in front any more, or the app goes
 * to the background. Moving between the board, the chat and the settings stays inside it.
 */
const open = new Set<string>();
const listeners = new Set<() => void>();
/** Room screens in front right now: 1 inside the Room, 0 outside. */
let inFront = 0;
/** System windows the Room itself opened (the photo picker). */
let holds = 0;

const keyOf = (userId: string, spaceId: string) => `${userId}:${spaceId}`;
const tell = () => listeners.forEach((listener) => listener());

export function isUnlocked(userId: string, spaceId: string): boolean {
  return open.has(keyOf(userId, spaceId));
}

/** For `useSyncExternalStore`: called whenever something is unlocked or locked. */
export function subscribeToVisit(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The answer was just proved (or chosen). */
export function unlockRoom(userId: string, spaceId: string) {
  open.add(keyOf(userId, spaceId));
  tell();
}

export function lockRoom() {
  if (open.size === 0) return;
  open.clear();
  tell();
}

/** A Room screen came to the front. Returns what to call when it no longer is. */
export function enterRoomScreen(): () => void {
  inFront += 1;
  return () => {
    inFront -= 1;
    // One Room screen hands over to the next within the same tick.
    setTimeout(() => {
      if (inFront === 0 && holds === 0) lockRoom();
    }, 0);
  };
}

export function appWentToBackground() {
  if (holds === 0) lockRoom();
}

/**
 * Runs something that puts a system window over the app while staying in the Room, such as the
 * photo picker: the phone calls that "background", and it must not end the visit.
 */
export async function keepRoomOpen<T>(action: () => Promise<T>): Promise<T> {
  holds += 1;
  try {
    return await action();
  } finally {
    holds -= 1;
  }
}
