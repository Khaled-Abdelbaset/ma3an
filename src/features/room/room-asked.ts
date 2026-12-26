/**
 * A notification of the Room, tapped or arriving while the app is in front, asks the Room's
 * screens to fetch again (V6-13). A screen already open is not mounted a second time, and pulling
 * down the notification shade does not count as leaving the app, so without this nothing on screen
 * might change.
 */
type Listener = () => void;

const listeners = new Set<Listener>();

export function askRoomToCatchUp(): void {
  listeners.forEach((listener) => listener());
}

export function onRoomAsked(listener: Listener): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
