import { droppableFetch } from './stale-requests';

const REST = 'https://x.supabase.co/rest/v1/messages';

/** A request that is answered only when aborted, as one that died while the phone slept. */
function hanging() {
  const signals: (AbortSignal | null | undefined)[] = [];
  const base = jest.fn((_: unknown, init?: RequestInit) => {
    signals.push(init?.signal);
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new TypeError('gone')));
    });
  });
  return { base: base as unknown as typeof fetch, signals };
}

it('gives up on waking a read that was waiting before the sleep', async () => {
  const { base } = hanging();
  const requests = droppableFetch(base);
  const read = requests.fetch(REST);
  requests.sleep();
  requests.wake();
  await expect(read).rejects.toMatchObject({ name: 'AbortError' });
});

it('leaves reads asked while asleep, writes and other requests alone', () => {
  const { base, signals } = hanging();
  const requests = droppableFetch(base);
  void requests.fetch(REST, { method: 'POST' });
  void requests.fetch('https://x.supabase.co/auth/v1/user');
  requests.sleep();
  void requests.fetch(REST);
  requests.wake();
  expect(signals.map((s) => s?.aborted ?? false)).toEqual([false, false, false]);
});

it("still obeys the caller's own time limit", async () => {
  const { base } = hanging();
  const outer = new AbortController();
  const read = droppableFetch(base).fetch(REST, { signal: outer.signal });
  outer.abort();
  await expect(read).rejects.toMatchObject({ name: 'AbortError' });
});
