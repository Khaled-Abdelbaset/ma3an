/**
 * A tapped notification asks the chat of its space to fetch again (V6-13). The chat already open
 * is not mounted a second time, and pulling down the notification shade does not count as leaving
 * the app, so without this a tap could change nothing on screen.
 */
type Listener = (spaceId: string) => void;

const listeners = new Set<Listener>();

export function askChatToCatchUp(spaceId: string): void {
  listeners.forEach((listener) => listener(spaceId));
}

export function onChatAsked(listener: Listener): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
