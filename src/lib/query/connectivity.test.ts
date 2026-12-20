import {
  isOnline,
  probeConnection,
  reportOffline,
  reportOnline,
  resetConnectivityForTests,
  trackedFetch,
  watchOffline,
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

describe('probeConnection', () => {
  it('marks the phone online when the server answers', async () => {
    reportOffline();
    await probeConnection(
      'https://x.test/health',
      trackedFetch(jest.fn().mockResolvedValue({ status: 200 })),
    );
    expect(isOnline()).toBe(true);
  });

  it('stays offline and does not throw when the request fails', async () => {
    reportOffline();
    const failing = trackedFetch(
      jest.fn().mockRejectedValue(new TypeError('Network request failed')),
    );
    await expect(probeConnection('https://x.test/health', failing)).resolves.toBeUndefined();
    expect(isOnline()).toBe(false);
  });
});

describe('watchOffline', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('does not probe while online', () => {
    const probe = jest.fn().mockResolvedValue(undefined);
    const stop = watchOffline(probe, { intervalMs: 1000 });
    jest.advanceTimersByTime(5000);
    expect(probe).not.toHaveBeenCalled();
    stop();
  });

  it('probes on an interval while offline and stops once online, then reports the reconnect', () => {
    const probe = jest.fn().mockResolvedValue(undefined);
    const onReconnect = jest.fn();
    const stop = watchOffline(probe, { intervalMs: 1000, onReconnect });
    reportOffline();
    jest.advanceTimersByTime(3000);
    expect(probe).toHaveBeenCalledTimes(3);
    reportOnline();
    expect(onReconnect).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(5000);
    expect(probe).toHaveBeenCalledTimes(3);
    stop();
  });
});
