/**
 * V7-5: a read asked for before the phone slept may never be answered, and whatever waits for it
 * (the chat's sync runs one at a time) then waits until the request's time limit. Coming back,
 * those reads are given up so that they can be asked again.
 *
 * Only reads of the database (GET): a write may have reached the server, and is left to end.
 */
export function droppableFetch(base: typeof fetch = (input, init) => fetch(input, init)) {
  const open = new Set<AbortController>();
  let asleep: AbortController[] = [];

  const wrapped: typeof fetch = async (input, init) => {
    const method = (init?.method ?? 'GET').toUpperCase();
    if (method !== 'GET' || !String(input).includes('/rest/v1/')) return base(input, init);
    const controller = new AbortController();
    const outer = init?.signal;
    const stop = () => controller.abort();
    if (outer?.aborted) stop();
    else outer?.addEventListener('abort', stop);
    open.add(controller);
    try {
      return await base(input, { ...init, signal: controller.signal });
    } catch (error) {
      // Whatever the platform threw: callers must see an abort, not a dead network.
      if (!controller.signal.aborted) throw error;
      const aborted = new Error('Aborted');
      aborted.name = 'AbortError';
      throw aborted;
    } finally {
      open.delete(controller);
      outer?.removeEventListener('abort', stop);
    }
  };

  return {
    fetch: wrapped,
    /** The app left the front: what is unanswered now is suspect. */
    sleep() {
      asleep = [...open];
    },
    /** Back in front: give up what was asked before the sleep and is still unanswered. */
    wake() {
      asleep.forEach((controller) => controller.abort());
      asleep = [];
    },
  };
}
