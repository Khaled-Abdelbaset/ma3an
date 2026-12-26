import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { AppState, type AppStateStatus } from 'react-native';

import { queryKeys } from '@/lib/query/keys';

import { CATCH_UP_WAITS_MS, catchUpRoom, watchForReturns } from './catch-up';
import { askChatToCatchUp } from './chat-asked';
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
  const refresh = jest.fn().mockResolvedValue(undefined);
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

it('asks again when the reactions or ticks could not be fetched', async () => {
  jest.mocked(syncRoom).mockResolvedValue(true);
  const refresh = jest.fn().mockRejectedValueOnce(new Error('network')).mockResolvedValue(null);
  const done = catchUpRoom(scope, refresh, () => false);
  await jest.advanceTimersByTimeAsync(all);
  await done;
  expect(refresh).toHaveBeenCalledTimes(2);
});

describe('a reaction that arrived while the chat was away', () => {
  let change: (state: AppStateStatus) => void = () => {};
  beforeEach(() => {
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
      change = listener;
      return { remove: jest.fn() };
    });
    jest.mocked(syncRoom).mockResolvedValue(true);
  });
  afterEach(() => jest.restoreAllMocks());

  /** The open chat's reactions: empty so far, and the first fetch after waking fails. */
  async function openChat() {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } },
    });
    const queryKey = queryKeys.roomReactions(scope.userId, scope.spaceId);
    const load = jest
      .fn<Promise<string[]>, []>()
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValue(['heart']);
    client.setQueryData(queryKey, []);
    const screen = new QueryObserver<string[]>(client, { queryKey, queryFn: load });
    const unmount = screen.subscribe(() => {});
    const stop = watchForReturns(client, scope);
    const shown = () => screen.getCurrentResult().data;
    return { shown, load, leave: () => (stop(), unmount(), client.clear()) };
  }

  it('shows after coming back to the app', async () => {
    const chat = await openChat();
    change('background');
    change('active');
    await jest.advanceTimersByTimeAsync(all);
    expect(chat.shown()).toEqual(['heart']);
    chat.leave();
  });

  it('shows after tapping its notification with the app still in front', async () => {
    const chat = await openChat();
    askChatToCatchUp(scope.spaceId);
    await jest.advanceTimersByTimeAsync(all);
    expect(chat.shown()).toEqual(['heart']);
    chat.leave();
  });

  it('is not fetched for a tap on another space', async () => {
    const chat = await openChat();
    askChatToCatchUp('elsewhere');
    await jest.advanceTimersByTimeAsync(all);
    expect(chat.load).not.toHaveBeenCalled();
    chat.leave();
  });
});
