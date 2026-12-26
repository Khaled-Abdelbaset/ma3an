/** How long the server has to answer before the connection is taken for dead. */
export const WAKE_REPLY_MS = 5000;

type Heartbeats = { sendHeartbeat: () => unknown };

/**
 * After a while in the background the Realtime socket can be dead while still looking open, and
 * the next heartbeat that would notice is up to 25 s away (V6-5). This sends one now and checks
 * on it a few seconds later: the client drops a connection whose heartbeat is still unanswered,
 * connects again and rejoins every channel, which is when screens fetch what they missed.
 * Returns a function that cancels the check.
 */
export function wakeRealtime(realtime: Heartbeats): () => void {
  void realtime.sendHeartbeat();
  const timer = setTimeout(() => void realtime.sendHeartbeat(), WAKE_REPLY_MS);
  return () => clearTimeout(timer);
}
