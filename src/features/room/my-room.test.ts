import type { SpaceSummary, SpaceType } from '@/features/spaces/types';

import { myRoom } from './my-room';

const space = (id: string, type: SpaceType, memberCount: number) =>
  ({ id, type, memberCount }) as SpaceSummary;

describe('myRoom', () => {
  it('has no partner without a couple space', () =>
    expect(myRoom([space('p', 'personal', 1), space('g', 'group', 3)])).toEqual({ state: 'none' }));
  it('waits while the couple space has one member', () =>
    expect(myRoom([space('c', 'couple', 1)])).toMatchObject({
      state: 'waiting',
      space: { id: 'c' },
    }));
  it('takes the oldest paired one of several, even over an older waiting one', () =>
    expect(
      myRoom([space('a', 'couple', 1), space('b', 'couple', 2), space('c', 'couple', 2)]),
    ).toMatchObject({ state: 'paired', space: { id: 'b' } }));
  it('takes the oldest waiting one when none is paired', () =>
    expect(myRoom([space('a', 'couple', 1), space('b', 'couple', 1)])).toMatchObject({
      space: { id: 'a' },
    }));
});
