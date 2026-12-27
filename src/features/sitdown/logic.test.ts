import {
  dayRange,
  daysBetween,
  followingSitDay,
  laterCards,
  liveStep,
  monthDays,
  myDeck,
  nextSitDay,
  shuffled,
  skyFor,
  walkDays,
  sitDayIn,
  sortPromises,
} from './logic';
import type { SitCycle, SitItem } from './types';

const ME = 'me';
const YOU = 'you';

const cycle = (over: Partial<SitCycle> = {}): SitCycle => ({
  id: 'c',
  dueDay: '2027-03-18',
  plannedDay: '2027-03-18',
  movedBy: null,
  startedAt: '2027-03-18T19:00:00Z',
  startedBy: ME,
  endedAt: null,
  turn: ME,
  cardId: null,
  doneUsers: [],
  rev: 1,
  createdAt: '2027-02-18T20:00:00Z',
  ...over,
});

const item = (over: Partial<SitItem> = {}): SitItem => ({
  id: 'i',
  cycleId: 'c',
  authorId: ME,
  mine: true,
  slot: 'note',
  day: '2027-03-01',
  shared: false,
  shownAt: null,
  laterAt: null,
  settledAt: null,
  createdAt: '2027-03-01T10:00:00Z',
  mediaKind: null,
  value: null,
  ...over,
});

describe('the day of the sit-down', () => {
  it('uses the last day of a shorter month', () => {
    expect(sitDayIn(2027, 2, 31)).toBe('2027-02-28');
    expect(sitDayIn(2028, 2, 30)).toBe('2028-02-29');
  });

  it('is today on the day, else the next one, across a year', () => {
    expect(nextSitDay(18, '2027-03-18')).toBe('2027-03-18');
    expect(nextSitDay(18, '2027-03-19')).toBe('2027-04-18');
    expect(nextSitDay(18, '2027-12-19')).toBe('2028-01-18');
  });

  it('gives one a month, whether the last was early or late', () => {
    expect(followingSitDay(18, '2027-03-18', '2027-03-16')).toBe('2027-04-18');
    expect(followingSitDay(18, '2027-03-18', '2027-03-25')).toBe('2027-04-18');
    expect(followingSitDay(18, '2027-03-18', '2027-04-20')).toBe('2027-05-18');
  });

  it('counts whole days, over a clock change too', () => {
    expect(daysBetween('2027-04-28', '2027-05-02')).toBe(4);
    expect(dayRange('2027-02-27', '2027-03-01')).toEqual([
      '2027-02-27',
      '2027-02-28',
      '2027-03-01',
    ]);
    expect(dayRange('2027-03-05', '2027-03-01')).toEqual(['2027-03-05']);
  });
});

describe('whose move it is', () => {
  const thanks = [
    item({ id: 't1', slot: 'thanks', shownAt: 'x' }),
    item({ id: 't2', slot: 'thanks', authorId: YOU, mine: false, shownAt: 'x' }),
  ];

  it('asks for both thank-yous before anything else', () => {
    expect(liveStep(cycle({ startedAt: null }), [], ME)).toBe('start');
    expect(liveStep(cycle(), [], ME)).toBe('thanks');
    expect(liveStep(cycle(), [thanks[0]], ME)).toBe('thanksWait');
    expect(liveStep(cycle(), [thanks[1]], ME)).toBe('thanks');
  });

  it('follows the card, then the turn, then closes', () => {
    expect(liveStep(cycle({ cardId: 'i' }), thanks, ME)).toBe('card');
    expect(liveStep(cycle(), thanks, ME)).toBe('myTurn');
    expect(liveStep(cycle({ turn: YOU }), thanks, ME)).toBe('theirTurn');
    expect(liveStep(cycle({ turn: null }), thanks, ME)).toBe('closing');
    expect(liveStep(cycle({ endedAt: 'x' }), thanks, ME)).toBe('ended');
  });
});

describe('the cards', () => {
  const items = [
    item({ id: 'b', day: '2027-03-05' }),
    item({ id: 'a', day: '2027-03-02', slot: 'face' }),
    item({ id: 'shown', shownAt: 'x', laterAt: '2027-03-18T19:10:00Z' }),
    item({ id: 'theirs', mine: false, shownAt: 'x', laterAt: '2027-03-18T19:05:00Z' }),
    item({ id: 'thanks', slot: 'thanks' }),
  ];

  it('deals me only my own unshown ones, oldest first', () => {
    expect(myDeck(items).map((card) => card.id)).toEqual(['a', 'b']);
  });

  it('keeps the set-aside ones in the order they were set aside', () => {
    expect(laterCards(items).map((card) => card.id)).toEqual(['theirs', 'shown']);
  });

  it('shuffles the same way for the same seed, losing none', () => {
    const once = shuffled(items, 7).map((card) => card.id);
    expect(shuffled(items, 7).map((card) => card.id)).toEqual(once);
    expect([...once].sort()).toEqual(items.map((card) => card.id).sort());
  });

  it('gives every day of the month, quiet ones too', () => {
    const days = monthDays([items[0], items[1]], '2027-03-03', '2027-03-04');
    expect(days.map((day) => [day.day, day.items.length])).toEqual([
      ['2027-03-02', 1],
      ['2027-03-03', 0],
      ['2027-03-04', 0],
      ['2027-03-05', 1],
    ]);
  });

  it('puts the open promises first', () => {
    const promise = { cycleId: 'c', itemId: null, ownerId: null, text: 'x' };
    const sorted = sortPromises([
      { ...promise, id: 'done', doneAt: 'x', createdAt: '1' },
      { ...promise, id: 'open', doneAt: null, createdAt: '2' },
    ]);
    expect(sorted.map((p) => p.id)).toEqual(['open', 'done']);
  });
});

describe('looking back', () => {
  it('plays only what was shown, and lets me swipe to my own', () => {
    const items = [item({ id: 'kept' }), item({ id: 'said', shownAt: 'x' })];
    const ids = (film: boolean) =>
      walkDays(items, '2027-03-01', '2027-03-01', film).flatMap((d) => d.items.map((i) => i.id));
    expect(ids(true)).toEqual(['said']);
    expect(ids(false).sort()).toEqual(['kept', 'said']);
  });

  it('changes the sky as the month goes, never past the last one', () => {
    expect([0, 10, 20, 29, 30].map((i) => skyFor(i, 30))).toEqual([0, 1, 2, 3, 3]);
    expect(skyFor(0, 0)).toBe(0);
  });
});
