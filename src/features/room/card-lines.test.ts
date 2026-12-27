import type { SpecialDate } from '@/features/dates/logic';
import { t } from '@/i18n';

import { cardDates, cardLabel, cardMarks } from './card-lines';

const date = (over: Partial<SpecialDate> & { id: string }): SpecialDate => ({
  spaceId: 's',
  title: over.id,
  date: '2027-06-01',
  time: null,
  kind: 'countdown',
  icon: 'heart',
  offsets: [],
  showOnHome: true,
  ...over,
});

const today = '2027-06-01';
const us = date({ id: 'us', kind: 'together', date: '2025-05-28' });
const trip = date({ id: 'trip', date: '2027-06-13', icon: 'plane' });
const nothing = {
  celebrations: [],
  days: null,
  daysTitle: null,
  daysIcon: null,
  next: null,
  nextWhen: null,
  nextIcon: null,
};

describe('cardDates', () => {
  it('says nothing without dates', () => {
    expect(cardDates([], today)).toEqual(nothing);
  });

  it('never shows a date that was not chosen for home', () => {
    const hidden = [us, trip, date({ id: 'party' })].map((d) => ({ ...d, showOnHome: false }));
    expect(cardDates(hidden, today)).toEqual(nothing);
  });

  it('counts from the earliest date shown on home, with its own name', () => {
    const later = date({ id: 'later', kind: 'together', date: '2026-01-01' });
    const secretFirst = date({
      id: 'hidden',
      kind: 'together',
      date: '2020-01-01',
      showOnHome: false,
    });
    const card = cardDates([later, secretFirst, us], today);
    expect(card.days).toBe(t('roomCard.daysOfUs', { count: 734 }));
    expect(card.daysTitle).toBe('us');
  });

  it('gives the next date its name and, apart from it, the time left', () => {
    const card = cardDates([date({ id: 'far', date: '2028-01-01' }), trip], today);
    expect(card.next).toBe('trip');
    expect(card.nextWhen).toBe(t('dates.daysLeft', { count: 12 }));
  });

  it('adds the time of day when the date has one', () => {
    const { nextWhen } = cardDates([{ ...trip, time: '21:30' }], today);
    expect(nextWhen?.startsWith(`${t('dates.daysLeft', { count: 12 })} · `)).toBe(true);
  });

  it('gives each named date the icon chosen for it', () => {
    const card = cardDates([{ ...us, icon: 'ring' }, trip], today);
    expect(card.daysIcon).toBe('ring');
    expect(card.nextIcon).toBe('airplane');
  });

  it('celebrates today, keeps the days and still counts to the next one', () => {
    const card = cardDates([us, trip, date({ id: 'party', icon: 'cake' })], today);
    expect(card.celebrations).toEqual([
      { id: 'party', icon: 'cake-variant', title: 'party', line: t('dates.countdownToday') },
    ]);
    expect(card.days).not.toBeNull();
    expect(card.next).toContain('trip');
  });

  it('calls the first day the first day', () => {
    expect(cardDates([us], '2025-05-28').days).toBe(t('roomHome.firstDay'));
  });

  it('does not repeat the name or the count of a milestone it celebrates', () => {
    const card = cardDates([us], '2026-05-28');
    expect(card.celebrations.map((c) => c.line)).toEqual([t('dates.daysTogether', { count: 365 })]);
    expect(card.days).toBeNull();
    expect(card.daysTitle).toBeNull();
  });

  it('celebrates two at most', () => {
    const many = ['a', 'b', 'c'].map((id) => date({ id }));
    expect(cardDates(many, today).celebrations).toHaveLength(2);
  });
});

describe('cardMarks', () => {
  it('has one mark for each kind that is new', () => {
    const kinds = (chat: boolean, scheduled: boolean, secret: boolean) =>
      cardMarks({ chat, scheduled, secret }).map((mark) => mark.kind);
    expect(kinds(false, false, false)).toEqual([]);
    expect(kinds(false, true, false)).toEqual(['scheduled']);
    expect(kinds(true, true, true)).toEqual(['chat', 'scheduled', 'secret']);
  });
});

describe('cardLabel', () => {
  it('reads everything on the card, in order, and skips what is missing', () => {
    const dates = cardDates([us, trip], today);
    const marks = cardMarks({ chat: true, scheduled: false, secret: true });
    expect(cardLabel({ title: 'Us two', dates, status: 'happy', marks })).toBe(
      [
        'Us two',
        dates.days,
        'us',
        dates.next,
        dates.nextWhen,
        'happy',
        t('roomCard.newChat'),
        t('roomCard.newSecret'),
        t('roomCard.enter'),
      ].join('. '),
    );
    expect(cardLabel({ title: 'Us two', dates: nothing, status: null, marks: [] })).toBe(
      `Us two. ${t('roomCard.enter')}`,
    );
  });
});
