import { useSyncExternalStore } from 'react';
import { onlineManager } from '@tanstack/react-query';

/**
 * Is the phone online? `@react-native-community/netinfo` is a native module and is not part of
 * the app (no new dev build for the data layer), so the answer is inferred from the requests
 * themselves: a fetch that throws (the platform's "network request failed") marks the phone
 * offline, the next answer from the server marks it online again. TanStack's `onlineManager`
 * carries the value, so a flip back to online refetches the stale queries on screen.
 */
let online = true;
const listeners = new Set<() => void>();

function set(next: boolean) {
  if (next === online) return;
  online = next;
  onlineManager.setOnline(next);
  listeners.forEach((listener) => listener());
}

/** The last known state. */
export function isOnline(): boolean {
  return online;
}

/** A request got an answer from the server (any status): the network works. */
export function reportOnline() {
  set(true);
}

/** A request failed before reaching the server: no network. */
export function reportOffline() {
  set(false);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True while the phone looks online. Re-renders when that changes. */
export function useIsOnline(): boolean {
  return useSyncExternalStore(subscribe, isOnline, isOnline);
}

/** A `fetch` that reports to the connectivity state, for the Supabase client's `global.fetch`. */
export function trackedFetch(base: typeof fetch = fetch): typeof fetch {
  return async (input, init) => {
    try {
      const response = await base(input, init);
      reportOnline();
      return response;
    } catch (error) {
      // An aborted request says nothing about the network.
      if (!(error instanceof Error && error.name === 'AbortError')) reportOffline();
      throw error;
    }
  };
}

/** Test helper: back to the initial state. */
export function resetConnectivityForTests() {
  online = true;
  onlineManager.setOnline(true);
  listeners.clear();
}
