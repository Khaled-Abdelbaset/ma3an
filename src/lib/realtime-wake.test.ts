import { WAKE_REPLY_MS, wakeRealtime } from './realtime-wake';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('sends a heartbeat at once and checks on it a few seconds later', () => {
  const sendHeartbeat = jest.fn();
  wakeRealtime({ sendHeartbeat });
  expect(sendHeartbeat).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(WAKE_REPLY_MS);
  expect(sendHeartbeat).toHaveBeenCalledTimes(2);
});

it('does not check once the app has left again', () => {
  const sendHeartbeat = jest.fn();
  wakeRealtime({ sendHeartbeat })();
  jest.advanceTimersByTime(WAKE_REPLY_MS);
  expect(sendHeartbeat).toHaveBeenCalledTimes(1);
});
