/** Tells the chat that the text it handed to the schedule screens is now scheduled. */
const listeners = new Set<() => void>();

export function onScheduled(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function announceScheduled() {
  listeners.forEach((listener) => listener());
}
