import { useSyncExternalStore } from 'react';

/**
 * Is the phone online? `@react-native-community/netinfo` is a native module and is not part of
 * the app (no new dev build for the data layer), so the answer is inferred from the requests
 * themselves: a fetch that throws (the platform's "network request failed") marks the phone
 * offline, the next answer from the server (or the offline probe, or the app returning to the
 * foreground) marks it online again. `setupQueryManagers()` hands the value to TanStack's
 * `onlineManager`, so a flip back to online refetches the stale queries on screen.
 */
let online = true;
const listeners = new Set<() => void>();

function set(next: boolean) {
  if (next === online) return;
  online = next;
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

/** Calls `listener` whenever the online state changes. Returns an unsubscribe function. */
export function subscribeOnline(listener: () => void): () => void {
  return subscribe(listener);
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
  listeners.clear();
}

/**
 * One cheap request to the server (its health endpoint) to find out whether the network is back.
 * It goes through `trackedFetch`, so an answer marks the phone online and a failure keeps it
 * offline. Gives up after `timeoutMs`.
 */
export async function probeConnection(
  url: string,
  fetcher: typeof fetch = trackedFetch(),
  timeoutMs = 5000,
): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    await fetcher(url, { method: 'GET', signal: controller.signal });
  } catch {
    // Still offline (or too slow): the state stays as it is.
  } finally {
    clearTimeout(timer);
  }
}

/**
 * While the phone looks offline, calls `probe` every `intervalMs` until an answer comes, and
 * calls `onReconnect` when the state flips back to online. Returns a stop function.
 */
export function watchOffline(
  probe: () => Promise<void>,
  options: { intervalMs?: number; onReconnect?: () => void } = {},
): () => void {
  const intervalMs = options.intervalMs ?? 12_000;
  let timer: ReturnType<typeof setInterval> | null = null;

  function sync() {
    if (!online && !timer) {
      timer = setInterval(() => void probe(), intervalMs);
    } else if (online && timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  let wasOnline = online;
  const listener = () => {
    sync();
    if (online && !wasOnline) options.onReconnect?.();
    wasOnline = online;
  };
  listeners.add(listener);
  sync();
  return () => {
    listeners.delete(listener);
    if (timer) clearInterval(timer);
  };
}
