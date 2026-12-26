import { CATCH_UP_WAITS_MS, catchUpRoom } from './catch-up';
import { roomStore } from './local';
import { syncRoom } from './local/sync';

jest.mock('./local', () => ({ roomStore: { isAvailable: jest.fn() } }));
jest.mock('./local/sync', () => ({ syncRoom: jest.fn() }));

const scope = { userId: 'me', spaceId: 'room' };
const all = CATCH_UP_WAITS_MS.reduce((sum, wait) => sum + wait, 0);

beforeEach(() => {
  jest.useFakeTimers();
  jest.resetAllMocks();
  jest.mocked(roomStore.isAvailable).mockResolvedValue(true);
});
afterEach(() => jest.useRealTimers());

async function run(stopped: () => boolean = () => false) {
  const refresh = jest.fn();
  const done = catchUpRoom(scope, refresh, stopped);
  await jest.advanceTimersByTimeAsync(all);
  await done;
  return refresh;
}

it('refreshes once when the server answers', async () => {
  jest.mocked(syncRoom).mockResolvedValue(true);
  expect(await run()).toHaveBeenCalledTimes(1);
  expect(syncRoom).toHaveBeenCalledTimes(1);
});

it('asks again while the network is not back yet', async () => {
  jest.mocked(syncRoom).mockResolvedValueOnce(false).mockResolvedValueOnce(false);
  jest.mocked(syncRoom).mockResolvedValue(true);
  expect(await run()).toHaveBeenCalledTimes(3);
  expect(syncRoom).toHaveBeenCalledTimes(3);
});

it('gives up after the last wait', async () => {
  jest.mocked(syncRoom).mockResolvedValue(false);
  await run();
  expect(syncRoom).toHaveBeenCalledTimes(CATCH_UP_WAITS_MS.length);
});

it('stops when the screen or the app is left', async () => {
  let left = false;
  jest.mocked(syncRoom).mockImplementation(async () => {
    left = true;
    return false;
  });
  expect(await run(() => left)).not.toHaveBeenCalled();
  expect(syncRoom).toHaveBeenCalledTimes(1);
});

it('refetches once in a build that keeps no copy', async () => {
  jest.mocked(roomStore.isAvailable).mockResolvedValue(false);
  expect(await run()).toHaveBeenCalledTimes(1);
  expect(syncRoom).not.toHaveBeenCalled();
});
