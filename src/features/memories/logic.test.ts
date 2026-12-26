import { localPhoto, opensAt, serverPhoto, sortMemories, validInput } from './logic';

const input = { kind: 'moment' as const, day: '2026-03-04', title: 'x' };

describe('validInput', () => {
  it('wants a title and a real day', () => {
    expect(validInput(input)).toBe(true);
    expect(validInput({ ...input, title: '   ' })).toBe(false);
    expect(validInput({ ...input, day: '4/3/2026' })).toBe(false);
    expect(validInput({ ...input, day: '1850-01-01' })).toBe(false);
  });

  it('holds the lengths the screens are told about', () => {
    expect(validInput({ ...input, title: 'a'.repeat(80), note: 'b'.repeat(3000) })).toBe(true);
    expect(validInput({ ...input, title: 'a'.repeat(81) })).toBe(false);
    expect(validInput({ ...input, note: 'b'.repeat(3001) })).toBe(false);
    const letter = { ...input, kind: 'letter' as const };
    expect(validInput({ ...letter, note: 'b'.repeat(4000) })).toBe(true);
    expect(validInput({ ...letter, note: 'b'.repeat(4001) })).toBe(false);
  });
});

describe('opensAt', () => {
  it('is the local start of the letter day', () => {
    expect(opensAt({ kind: 'letter', day: '2026-03-04' })).toBe(new Date(2026, 2, 4).toISOString());
  });

  it('is nothing for anything else', () => {
    expect(opensAt({ kind: 'date', day: '2026-03-04' })).toBeUndefined();
  });
});

it('sorts by day, then by when it was made, newest first', () => {
  const sorted = sortMemories([
    { day: '2025-01-01', time: null, createdAt: '2026-01-02' },
    { day: '2026-01-01', time: null, createdAt: '2026-01-01' },
    { day: '2026-01-01', time: null, createdAt: '2026-01-03' },
  ]);
  expect(sorted.map((m) => m.createdAt)).toEqual(['2026-01-03', '2026-01-01', '2026-01-02']);
});

it('orders one day by time, the ones without it last', () => {
  const sorted = sortMemories([
    { day: '2026-01-01', time: null, createdAt: '3' },
    { day: '2026-01-01', time: '09:00', createdAt: '2' },
    { day: '2026-01-01', time: '21:30', createdAt: '1' },
  ]);
  expect(sorted.map((m) => m.time)).toEqual(['21:30', '09:00', null]);
});

it('takes no time, or a real one on a 24-hour clock', () => {
  expect(validInput({ ...input, time: '00:00' })).toBe(true);
  expect(validInput({ ...input, time: '23:59' })).toBe(true);
  expect(validInput({ ...input, time: '24:00' })).toBe(false);
  expect(validInput({ ...input, time: '9:30' })).toBe(false);
});

it('keeps the server file and the phone copy apart', () => {
  expect(serverPhoto('s', 'p')).toBe('s/p.bin');
  expect(localPhoto('s', 'p')).toBe('room-memories/s/p.jpg');
});
