import { avatarOverflow, cardTone, homeTotals, isDarkColor, progressFraction } from './home';
import type { SpaceSummary } from './types';

const space = (done: number, total: number, streak: number): SpaceSummary => ({
  id: String(Math.random()),
  title: 'x',
  type: 'group',
  maxMembers: 10,
  memberCount: 2,
  inviteCode: null,
  isOwner: false,
  progress: { done, total },
  color: null,
  streak,
  members: [],
});

describe('progressFraction', () => {
  it('is empty with no tasks and clamps', () => {
    expect(progressFraction(0, 0)).toBe(0);
    expect(progressFraction(1, 4)).toBe(0.25);
    expect(progressFraction(9, 4)).toBe(1);
  });
});

describe('homeTotals', () => {
  it('sums progress and takes the best streak', () => {
    expect(homeTotals([space(1, 3, 2), space(2, 2, 5)])).toEqual({
      spaces: 2,
      done: 3,
      total: 5,
      bestStreak: 5,
    });
    expect(homeTotals([]).spaces).toBe(0);
  });
});

describe('avatarOverflow', () => {
  it('limits and counts the rest', () => {
    expect(avatarOverflow([1, 2, 3, 4, 5], 3)).toEqual({ shown: [1, 2, 3], extra: 2 });
    expect(avatarOverflow([1], 3)).toEqual({ shown: [1], extra: 0 });
  });
});

describe('cardTone', () => {
  it('uses dark text on light colors and white on dark ones', () => {
    expect(cardTone('#F6E7C1')?.text).toBe('#000000');
    expect(cardTone('#1F3A34')?.text).toBe('#FFFFFF');
    expect(isDarkColor('#1F3A34')).toBe(true);
  });
  it('returns null without a valid color', () => {
    expect(cardTone(null)).toBeNull();
    expect(cardTone('red')).toBeNull();
  });
});
