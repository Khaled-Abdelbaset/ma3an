import { burst, countdownParts, secondsToMidnight } from './midnight';
import { buildSteps, photoDuration, scrollShare, stepDuration, underSong } from './steps';
import type { YearReport } from './types';

const empty: YearReport = { year: 2026, me: { name: 'A' }, partner: { name: 'B' } };

describe('buildSteps', () => {
  it('has only a cover and an end when nothing was added', () => {
    expect(buildSteps(empty)).toEqual([{ kind: 'cover' }, { kind: 'end' }]);
  });

  it('skips what is missing or blank, and shows the partner first', () => {
    const steps = buildSteps({
      ...empty,
      me: { name: 'A', letter: 'hi', word: '  ', predictions: ['x'] },
      partner: { name: 'B', letter: 'yo', photos: [] },
      numbers: {},
    });
    expect(steps).toEqual([
      { kind: 'cover' },
      { kind: 'letter', from: 'partner' },
      { kind: 'letter', from: 'me' },
      { kind: 'predictions' },
      { kind: 'end' },
    ]);
  });

  it('gives longer letters and voices more time', () => {
    const report = {
      ...empty,
      me: { name: 'A', letter: 'a'.repeat(400), voice: { source: 'v', durationMs: 60_000 } },
      partner: { name: 'B', letter: 'a' },
    };
    expect(stepDuration({ kind: 'letter', from: 'me' }, report)).toBeGreaterThan(
      stepDuration({ kind: 'letter', from: 'partner' }, report),
    );
    expect(stepDuration({ kind: 'voice', from: 'me' }, report)).toBe(63_000);
  });

  it('leaves time to read all of a very long letter and caption', () => {
    const caption = 'c'.repeat(300);
    const photos = [
      { id: '1', source: 'a', caption },
      { id: '2', source: 'b' },
    ];
    const report = { ...empty, me: { name: 'A', letter: 'a'.repeat(5000), photos } };
    expect(stepDuration({ kind: 'letter', from: 'me' }, report)).toBeGreaterThan(300_000);
    expect(photoDuration(photos[0]!)).toBeGreaterThan(photoDuration(photos[1]!) + 15_000);
    expect(stepDuration({ kind: 'photos', from: 'me' }, report)).toBe(
      photoDuration(photos[0]!) + photoDuration(photos[1]!),
    );
  });

  it('moves a long page from its top to its end, each photo on its own', () => {
    const letter = { kind: 'letter', from: 'me' } as const;
    expect(scrollShare(letter, empty, 0.1)).toBe(0);
    expect(scrollShare(letter, empty, 0.5)).toBeCloseTo(0.45, 1);
    expect(scrollShare(letter, empty, 0.95)).toBe(1);
    const photos = [1, 2, 3].map((n) => ({ id: `${n}`, source: 'a' }));
    const report = { ...empty, me: { name: 'A', photos } };
    const step = { kind: 'photos', from: 'me' } as const;
    expect(scrollShare(step, report, 0.32)).toBe(1);
    expect(scrollShare(step, report, 0.34)).toBe(0);
  });

  it('plays my song when the partner added none', () => {
    const song = { source: 's', title: 't' };
    expect(underSong({ ...empty, me: { name: 'A', song } })).toBe(song);
  });
});

describe('midnight', () => {
  it('counts to the local new year and stops at zero', () => {
    expect(secondsToMidnight(2026, new Date(2026, 11, 31, 23, 59, 50))).toBe(10);
    expect(secondsToMidnight(2026, new Date(2027, 0, 1, 0, 0, 5))).toBe(0);
  });

  it('splits the countdown and draws each spark', () => {
    expect(countdownParts(9)).toEqual([9]);
    expect(countdownParts(3905)).toEqual([1, 5, 5]);
    expect(burst(16, 80)).toHaveLength(16);
  });
});
