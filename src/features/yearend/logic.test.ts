import {
  VIDEO_BYTES,
  currentYear,
  inSeason,
  lastPhotoOpen,
  midnightYear,
  nextChange,
  phaseOf,
  progressOf,
  questionsForMe,
  refusal,
  revealedYears,
  showsEntry,
  timeLeft,
  topMode,
  videoBitrate,
} from './logic';
import { buildYearReminders } from './reminders';
import { partnerYear, quizOf, daysTogether } from './report-logic';
import type { YearItem, YearKind, YearWindow } from './types';

const window: YearWindow = {
  year: 2026,
  timeZone: 'Africa/Cairo',
  opensAt: '2026-12-17T22:00:00Z',
  revealAt: '2026-12-31T21:00:00Z',
  midnightAt: '2026-12-31T22:00:00Z',
  capsuleAuthors: [],
};
const at = (iso: string) => Date.parse(iso);

const item = (kind: YearKind, over: Partial<YearItem> = {}): YearItem => ({
  id: `${kind}-${over.slot ?? 0}-${over.mine ?? true}`,
  year: 2026,
  authorId: 'me',
  mine: true,
  kind,
  slot: 0,
  crown: null,
  refId: null,
  value: { text: kind },
  createdAt: '',
  ...over,
});

describe('phases', () => {
  it('follows the server instants', () => {
    expect(phaseOf(window, at('2026-12-17T21:59:00Z'))).toBe('none');
    expect(phaseOf(window, at('2026-12-31T20:59:00Z'))).toBe('adding');
    expect(phaseOf(window, at('2026-12-31T21:00:00Z'))).toBe('revealed');
    expect(phaseOf(window, at('2026-12-31T22:00:00Z'))).toBe('midnight');
    expect(phaseOf(null, 0)).toBe('none');
    expect(nextChange(window, at('2026-12-31T21:30:00Z'))).toBe(at(window.midnightAt));
    expect(nextChange(window, at('2027-02-01T00:00:00Z'))).toBeNull();
  });

  it('picks the year being added to, else the newest', () => {
    const last = {
      ...window,
      year: 2025,
      opensAt: '2025-12-17T22:00:00Z',
      revealAt: '2025-12-31T21:00:00Z',
      midnightAt: '2025-12-31T22:00:00Z',
    };
    expect(currentYear([window, last], at('2026-12-20T00:00:00Z'))?.year).toBe(2026);
    expect(currentYear([window, last], at('2027-03-01T00:00:00Z'))?.year).toBe(2026);
    expect(revealedYears([window, last], at('2026-12-20T00:00:00Z'))).toEqual([last]);
  });

  it('shows the entry for the two weeks and the first week of January', () => {
    expect(inSeason('2026-12-17')).toBe(false);
    expect(inSeason('2026-12-18')).toBe(true);
    expect(showsEntry('2027-01-07')).toBe(true);
    expect(showsEntry('2027-01-08')).toBe(false);
  });

  it('opens the surprise by itself from midnight, for a week', () => {
    expect(midnightYear([window], at('2026-12-31T21:59:59Z'))).toBeNull();
    expect(midnightYear([window], at('2026-12-31T22:00:00Z'))).toBe(2026);
    expect(midnightYear([window], at('2027-01-06T10:00:00Z'))).toBe(2026);
    expect(midnightYear([window], at('2027-01-08T10:00:00Z'))).toBeNull();
    expect(midnightYear([], at('2027-01-01T00:00:00Z'))).toBeNull();
  });

  it('takes the last photo from the reveal, for a week', () => {
    expect(lastPhotoOpen(window, at('2026-12-31T20:59:00Z'))).toBe(false);
    expect(lastPhotoOpen(window, at('2026-12-31T21:00:00Z'))).toBe(true);
    expect(lastPhotoOpen(window, at('2027-01-08T00:00:00Z'))).toBe(false);
    expect(partnerYear('Sara', [item('last', { id: 'l' })], { l: 'a' }).lastPhoto).toEqual({
      source: 'a',
      caption: 'last',
    });
  });

  it('counts down', () => {
    expect(timeLeft(at(window.revealAt), at('2026-12-29T19:30:00Z'))).toEqual({
      days: 2,
      hours: 1,
      minutes: 30,
    });
    expect(timeLeft(0, 5)).toEqual({ days: 0, hours: 0, minutes: 0 });
  });
});

describe('files', () => {
  it('refuses long and large ones', () => {
    expect(refusal('video', { bytes: 100, ms: 30_500 })).toBeNull();
    expect(refusal('video', { bytes: 100, ms: 32_000 })).toBe('long');
    expect(refusal('video', { bytes: VIDEO_BYTES + 1, ms: 5000 })).toBe('big');
  });

  it('keeps a 30 second clip under the limit', () => {
    expect((videoBitrate(30_000) / 8) * 30).toBeLessThan(VIDEO_BYTES);
    expect(videoBitrate(2000)).toBe(1_600_000);
  });
});

describe('what was added', () => {
  const question = item('question', { mine: false, slot: 2 });
  const answer = item('answer', { slot: 2, refId: question.id, value: { text: 'yes' } });

  it('counts only mine of that year', () => {
    const items = [item('letter'), item('photo', { slot: 1 }), question];
    expect(progressOf(items, 2026)).toMatchObject({ done: 2, photos: 1, letter: true });
    expect(progressOf(items, 2025).done).toBe(0);
  });

  it('takes a separate top three, with or without monthly photos', () => {
    const top = item('top', { id: 'top', slot: 2 });
    expect(progressOf([top], 2026).done).toBe(1);
    expect(topMode([top])).toBe('own');
    expect(topMode([item('photo', { slot: 1, crown: 1 })])).toBe('crown');
    expect(topMode([item('photo', { slot: 1 })])).toBeNull();
    expect(partnerYear('Sara', [top], { top: 'a' }).photos).toMatchObject([{ crown: 2 }]);
  });

  it('pairs their questions with my answers', () => {
    expect(questionsForMe([question, answer], 2026)).toEqual([{ question, answer }]);
    expect(quizOf([question, answer], false)).toEqual([
      { id: question.id, question: 'question', answer: 'yes' },
    ]);
    expect(quizOf([question], false)).toBeUndefined();
  });

  it('builds a side of the report, the crowned photo first', () => {
    const jan = item('photo', { id: 'jan', slot: 1 });
    const may = item('photo', { id: 'may', slot: 5, crown: 1 });
    const side = partnerYear('Sara', [jan, may, item('card')], { jan: 'a', may: 'b' });
    expect(side.photos?.map((p) => p.id)).toEqual(['may', 'jan']);
    expect(side.thanks).toBe('card');
    expect(side.voice).toBeUndefined();
    expect(daysTogether('2026-12-01', 2026)).toBe(30);
  });
});

describe('reminders', () => {
  const build = (items: YearItem[], now: string) =>
    buildYearReminders({ spaceId: 's', window, items, now: new Date(now) });

  it('nudges, then rings at the reveal and at midnight', () => {
    const plan = build([], '2026-12-18T08:00:00Z');
    expect(plan.map((r) => r.identifier.split(':').pop())).toEqual([
      'start',
      'middle',
      'soon',
      'last',
      'reveal',
      'midnight',
    ]);
    expect(plan.at(-1)?.data).toMatchObject({ midnight: '1', year: '2026' });
    expect(plan.at(-2)?.trigger.at.toISOString()).toBe('2026-12-31T21:00:00.000Z');
  });

  it('keeps only what is still to come', () => {
    expect(build([], '2026-12-31T21:30:00Z')).toHaveLength(1);
  });
});
