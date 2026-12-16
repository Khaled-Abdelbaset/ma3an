import {
  dayPart,
  firstName,
  groupSpaces,
  homeSummary,
  isGroupCollapsed,
  parseCollapsedChoices,
  partnerOf,
  partnerToday,
  spaceStatus,
} from './home-groups';
import type { SpaceSummary, SpaceType } from './types';

function make(id: string, type: SpaceType, extra: Partial<SpaceSummary> = {}): SpaceSummary {
  return {
    id,
    title: id,
    type,
    maxMembers: 10,
    memberCount: 2,
    inviteCode: null,
    isOwner: false,
    progress: { done: 0, total: 0 },
    color: null,
    streak: 0,
    members: [],
    ...extra,
  };
}

describe('groupSpaces', () => {
  it('orders couple, group, personal and keeps the server order inside a group', () => {
    const groups = groupSpaces([
      make('p1', 'personal'),
      make('g1', 'group'),
      make('c1', 'couple'),
      make('g2', 'group'),
    ]);
    expect(groups.map((g) => g.type)).toEqual(['couple', 'group', 'personal']);
    expect(groups[1].spaces.map((s) => s.id)).toEqual(['g1', 'g2']);
  });

  it('leaves out a type with no space', () => {
    expect(groupSpaces([make('p1', 'personal')]).map((g) => g.type)).toEqual(['personal']);
    expect(groupSpaces([])).toEqual([]);
  });
});

describe('isGroupCollapsed', () => {
  it('folds personal only when there are more than three', () => {
    expect(isGroupCollapsed('personal', 3, {})).toBe(false);
    expect(isGroupCollapsed('personal', 4, {})).toBe(true);
    expect(isGroupCollapsed('group', 9, {})).toBe(false);
    expect(isGroupCollapsed('couple', 1, {})).toBe(false);
  });

  it('lets the saved choice win either way', () => {
    expect(isGroupCollapsed('personal', 9, { personal: false })).toBe(false);
    expect(isGroupCollapsed('group', 1, { group: true })).toBe(true);
  });
});

describe('parseCollapsedChoices', () => {
  it('reads valid choices and ignores the rest', () => {
    expect(
      parseCollapsedChoices('{"group":true,"personal":false,"couple":"x","other":true}'),
    ).toEqual({
      group: true,
      personal: false,
    });
  });

  it('survives empty, broken and non-object input', () => {
    expect(parseCollapsedChoices(null)).toEqual({});
    expect(parseCollapsedChoices('{')).toEqual({});
    expect(parseCollapsedChoices('5')).toEqual({});
    expect(parseCollapsedChoices('null')).toEqual({});
  });
});

describe('homeSummary', () => {
  it('sums progress and takes the best streak', () => {
    expect(
      homeSummary([
        make('a', 'couple', { progress: { done: 3, total: 4 }, streak: 12 }),
        make('b', 'group', { progress: { done: 2, total: 4 }, streak: 5 }),
      ]),
    ).toEqual({ done: 5, total: 8, bestStreak: 12 });
    expect(homeSummary([])).toEqual({ done: 0, total: 0, bestStreak: 0 });
  });
});

describe('dayPart', () => {
  it('is morning from 5 to 11 and evening otherwise', () => {
    expect(dayPart(4)).toBe('evening');
    expect(dayPart(5)).toBe('morning');
    expect(dayPart(11)).toBe('morning');
    expect(dayPart(12)).toBe('evening');
    expect(dayPart(23)).toBe('evening');
  });
});

describe('spaceStatus', () => {
  it('waits for the partner of a one-person couple', () => {
    expect(spaceStatus(make('c', 'couple', { memberCount: 1 }))).toBe('waiting');
    expect(spaceStatus(make('g', 'group', { memberCount: 1 }))).toBe('empty');
  });

  it('tells empty, all done and in progress apart', () => {
    expect(spaceStatus(make('a', 'personal'))).toBe('empty');
    expect(spaceStatus(make('b', 'personal', { progress: { done: 2, total: 2 } }))).toBe('allDone');
    expect(spaceStatus(make('c', 'couple', { progress: { done: 1, total: 2 } }))).toBe('progress');
  });
});

describe('names', () => {
  it('takes the first word and the other member', () => {
    expect(firstName('  Sara Ali ')).toBe('Sara');
    expect(firstName('')).toBe('');
    const space = make('c', 'couple', {
      members: [
        { userId: 'me', name: 'Khaled', nickname: '', doneToday: 0 },
        { userId: 'her', name: 'Sara', nickname: '', doneToday: 0 },
      ],
    });
    expect(partnerOf(space, 'me')?.name).toBe('Sara');
    expect(partnerOf(make('c', 'couple'), 'me')).toBeUndefined();
  });
});

describe('partnerToday', () => {
  const couple = (nickname: string, doneToday: number, total: number) =>
    make('c', 'couple', {
      progress: { done: 0, total },
      members: [
        { userId: 'me', name: 'Khaled', nickname: '', doneToday: 0 },
        { userId: 'her', name: 'Sara Ali', nickname, doneToday },
      ],
    });

  it('prefers my private nickname, then the first name', () => {
    expect(partnerToday(couple('Habibti', 0, 2), 'me')?.name).toBe('Habibti');
    expect(partnerToday(couple('', 0, 2), 'me')?.name).toBe('Sara');
  });
  it('is done only when she finished everything due today', () => {
    expect(partnerToday(couple('', 2, 2), 'me')?.done).toBe(true);
    expect(partnerToday(couple('', 1, 2), 'me')?.done).toBe(false);
  });
  it('is null with nothing to do or while waiting for a partner', () => {
    expect(partnerToday(couple('', 0, 0), 'me')).toBeNull();
    expect(partnerToday(make('c', 'couple'), 'me')).toBeNull();
  });
});
