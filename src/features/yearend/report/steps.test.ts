import { burst, countdownParts, secondsToMidnight } from './midnight';
import { buildSteps, stepDuration, underSong } from './steps';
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
