import {
  isOnline,
  reportOffline,
  reportOnline,
  resetConnectivityForTests,
  trackedFetch,
} from './connectivity';

beforeEach(resetConnectivityForTests);

describe('connectivity from requests', () => {
  it('goes offline when a request cannot reach the server', async () => {
    const fetcher = trackedFetch(
      jest.fn().mockRejectedValue(new TypeError('Network request failed')),
    );
    await expect(fetcher('https://x.test')).rejects.toThrow('Network request failed');
    expect(isOnline()).toBe(false);
  });

  it('comes back online on any answer, even an error status', async () => {
    reportOffline();
    const fetcher = trackedFetch(jest.fn().mockResolvedValue({ status: 500 }));
    await fetcher('https://x.test');
    expect(isOnline()).toBe(true);
  });

  it('ignores an aborted request', async () => {
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    const fetcher = trackedFetch(jest.fn().mockRejectedValue(abort));
    await expect(fetcher('https://x.test')).rejects.toThrow();
    expect(isOnline()).toBe(true);
  });

  it('starts online and can be flipped by reports', () => {
    expect(isOnline()).toBe(true);
    reportOffline();
    expect(isOnline()).toBe(false);
    reportOnline();
    expect(isOnline()).toBe(true);
  });
});
