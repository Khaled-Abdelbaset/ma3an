import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { AppState, type AppStateStatus } from 'react-native';

import { queryKeys } from '@/lib/query/keys';

import { CATCH_UP_WAITS_MS, catchUpRoom, watchForReturns } from './catch-up';
import { roomStore } from './local';
import { syncRoom } from './local/sync';
import { askRoomToCatchUp } from './room-asked';

jest.mock('./local', () => ({ roomStore: { isAvailable: jest.fn() } }));
jest.mock('./local/sync', () => ({ syncRoom: jest.fn() }));

const me = 'me';
const room = 'room';
const all = CATCH_UP_WAITS_MS.reduce((sum, wait) => sum + wait, 0);

let change: (state: AppStateStatus) => void = () => {};

beforeEach(() => {
  jest.useFakeTimers();
  jest.resetAllMocks();
  jest.mocked(roomStore.isAvailable).mockResolvedValue(true);
  jest.mocked(syncRoom).mockResolvedValue(true);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    change = listener;
    return { remove: jest.fn() };
  });
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('catchUpRoom', () => {
  async function run(
    sync: () => Promise<boolean>,
    refresh: jest.Mock = jest.fn().mockResolvedValue(null),
    stopped: () => boolean = () => false,
  ) {
    const done = catchUpRoom(sync, refresh, stopped);
    await jest.advanceTimersByTimeAsync(all);
    await done;
    return refresh;
  }

  it('asks once when the server answers', async () => {
    const sync = jest.fn().mockResolvedValue(true);
    expect(await run(sync)).toHaveBeenCalledTimes(1);
    expect(sync).toHaveBeenCalledTimes(1);
  });

  it('asks again while the sync cannot reach the server', async () => {
    const sync = jest.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(false);
    sync.mockResolvedValue(true);
    expect(await run(sync)).toHaveBeenCalledTimes(3);
  });

  it('asks again when a refetch failed', async () => {
    const refresh = jest.fn().mockRejectedValueOnce(new Error('network')).mockResolvedValue(null);
    await run(async () => true, refresh);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('gives up after the last wait', async () => {
    const sync = jest.fn().mockResolvedValue(false);
    await run(sync);
    expect(sync).toHaveBeenCalledTimes(CATCH_UP_WAITS_MS.length);
  });

  it('stops when the app is left', async () => {
    let left = false;
    const sync = jest.fn(async () => {
      left = true;
      return false;
    });
    const refresh = await run(sync, jest.fn(), () => left);
    expect(refresh).not.toHaveBeenCalled();
    expect(sync).toHaveBeenCalledTimes(1);
  });
});

describe('the Room screens after being away', () => {
  let client: QueryClient;
  let stops: (() => void)[] = [];

  beforeEach(() => {
    client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } },
    });
    client.setQueryData(queryKeys.myRoom(me), { id: room });
    stops = [watchForReturns(client, me)];
  });
  afterEach(() => {
    stops.forEach((stop) => stop());
    client.clear();
  });

  /** A screen that shows 'old'; the first fetch after waking fails, the next brings 'new'. */
  function screen(queryKey: readonly unknown[]) {
    const load = jest
      .fn<Promise<string>, []>()
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValue('new');
    client.setQueryData(queryKey, 'old');
    const observer = new QueryObserver<string>(client, { queryKey, queryFn: load });
    stops.push(observer.subscribe(() => {}));
    return { load, shown: () => observer.getCurrentResult().data };
  }

  const screens = {
    messages: queryKeys.roomMessages(me, room),
    reactions: queryKeys.roomReactions(me, room),
    ticks: queryKeys.roomReceipts(me, room),
    pins: queryKeys.roomPins(me, room),
    stars: queryKeys.roomStars(me, room),
    photos: queryKeys.roomPhotos(me, room),
    unread: queryKeys.roomUnread(me, room),
    secrets: queryKeys.roomSecrets(me, room),
    scheduled: queryKeys.roomScheduled(me, room),
    delivered: queryKeys.roomDelivered(me, room),
    board: queryKeys.boardStrokes(me, room),
    dates: queryKeys.roomDates(me, room),
    memories: queryKeys.roomMemories(me, room),
    moods: queryKeys.statuses(me, room),
  };

  it.each(Object.entries(screens))('%s: fetched on coming back, and again', async (_, key) => {
    const open = screen(key);
    change('background');
    change('active');
    await jest.advanceTimersByTimeAsync(all);
    expect(open.shown()).toBe('new');
    expect(syncRoom).toHaveBeenCalledWith({ userId: me, spaceId: room });
  });

  it('are fetched for a notification with the app still in front', async () => {
    const open = screen(screens.reactions);
    askRoomToCatchUp();
    await jest.advanceTimersByTimeAsync(all);
    expect(open.shown()).toBe('new');
  });

  it('leaves what is being sent, and sent photos, alone', async () => {
    const outbox = queryKeys.roomOutbox(me, room);
    client.setQueryData(outbox, ['waiting']);
    const waiting = new QueryObserver(client, { queryKey: outbox, enabled: false });
    stops.push(waiting.subscribe(() => {}));
    const photo = screen(queryKeys.roomMedia(me, 'photo'));
    askRoomToCatchUp();
    await jest.advanceTimersByTimeAsync(all);
    expect(client.getQueryData(outbox)).toEqual(['waiting']);
    expect(photo.load).not.toHaveBeenCalled();
  });
});
