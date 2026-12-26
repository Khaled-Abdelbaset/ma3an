import { onRoomAsked } from '@/features/room/room-asked';

import { noticeNotification, openNotification } from './open';

const SPACE = '0b9b3d0e-5a54-4e5b-9d1c-3f2b8a1c4d5e';
const OTHER = '2b9b3d0e-5a54-4e5b-9d1c-3f2b8a1c4d5e';
const CHAT = 'spaces/[id]/room-chat';

type Route = { key: string; name: string; params?: object };
type State = { index: number; routes: Route[] } & Record<string, unknown>;

// Expo Router's own stack logic, so the test fails if `dangerouslySingular` stops meaning this.
const { StackRouter } = jest.requireActual('expo-router/build/layouts/stack-router');
const names = ['index', 'spaces/[id]', CHAT, 'spaces/[id]/room-pins'];
const stack = StackRouter({});

/** The stack after a push, as `router.push(href, options)` would leave it. */
function push(state: State, name: string, params: object, singular?: boolean): State {
  // It answers with the new state, or with null when the action is not its own.
  return stack.getStateForAction(
    state,
    { type: 'PUSH', payload: { name, params, ...(singular ? { singular } : {}) } },
    { routeNames: names, routeParamList: {}, routeGetIdList: {} },
  ).state as State;
}

/** Taps a notification with this stack on screen. */
function tap(state: State, data: unknown): State {
  let next = state;
  openNotification(
    {
      push: (href, options) => {
        const { pathname, params } = href as { pathname: string; params: object };
        next = push(state, pathname.slice(1), params, !!options?.dangerouslySingular);
      },
    },
    data,
  );
  return next;
}

const home: State = {
  type: 'stack',
  key: 'root',
  index: 0,
  routeNames: names,
  preloadedRoutes: [],
  routes: [{ key: 'home', name: 'index' }],
};
const message = { spaceId: SPACE, room: '1' };
const seen = (state: State) => state.routes.map((route) => route.name);

describe('openNotification', () => {
  it('opens the chat when it is not open yet', () => {
    expect(seen(tap(home, message))).toEqual(['index', CHAT]);
  });

  it('stays on the chat already on screen, without a second copy', () => {
    const open = push(home, CHAT, { id: SPACE });
    const after = tap(tap(open, message), message);
    expect(seen(after)).toEqual(['index', CHAT]);
    // The same key: the screen is not mounted again.
    expect(after.routes[1].key).toBe(open.routes[1].key);
  });

  it('brings a chat that is under another screen back to the top', () => {
    const covered = push(push(home, CHAT, { id: SPACE }), 'spaces/[id]/room-pins', { id: SPACE });
    const after = tap(covered, message);
    expect(seen(after)).toEqual(['index', 'spaces/[id]/room-pins', CHAT]);
    expect(after.routes[2].key).toBe(covered.routes[1].key);
  });

  it('does the same for a habit space', () => {
    const open = push(home, 'spaces/[id]', { id: SPACE });
    expect(seen(tap(open, { spaceId: SPACE }))).toEqual(['index', 'spaces/[id]']);
  });

  it('keeps the screens of two spaces apart', () => {
    const open = push(home, 'spaces/[id]', { id: OTHER });
    expect(seen(tap(open, { spaceId: SPACE }))).toEqual(['index', 'spaces/[id]', 'spaces/[id]']);
  });

  it('asks the Room screens to fetch again, on a tap or a push in front', () => {
    const asked = jest.fn();
    const stop = onRoomAsked(asked);
    tap(push(home, CHAT, { id: SPACE }), message);
    noticeNotification(message);
    // A habit notification is not about the Room.
    tap(home, { spaceId: SPACE });
    noticeNotification({ spaceId: SPACE });
    stop();
    expect(asked).toHaveBeenCalledTimes(2);
  });

  it('does nothing for a payload without a space', () => {
    expect(tap(home, { room: '1' })).toBe(home);
  });
});
