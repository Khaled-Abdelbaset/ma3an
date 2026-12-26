import type { Memory } from '../types';
import {
  daysUntil,
  draftOf,
  firstOpeningDay,
  firstProblem,
  letterState,
  newMemoryOf,
  onThisDay,
  shiftDay,
  stepProblem,
  stepsFor,
  timelineRows,
} from './logic';

const TODAY = '2026-12-25';

const memory = (over: Partial<Memory> = {}): Memory => ({
  id: 'a',
  kind: 'moment',
  day: TODAY,
  time: null,
  title: 'A walk',
  note: null,
  photoUri: null,
  authorId: 'me',
  mine: true,
  locked: false,
  createdAt: '2026-12-25T10:00:00Z',
  ...over,
});

describe('steps', () => {
  it('asks a letter for its words and a keepsake for a photo or note', () => {
    expect(stepsFor('trip', false)).toEqual(['kind', 'keepsake', 'title', 'day']);
    expect(stepsFor('letter', false)).toEqual(['kind', 'words', 'title', 'day']);
    expect(stepsFor('letter', true)).toEqual(['words', 'title', 'day']);
  });

  it('starts a keepsake today and a letter with no opening day', () => {
    expect(draftOf(undefined, 'moment', TODAY).day).toBe(TODAY);
    expect(draftOf(undefined, 'letter', TODAY).day).toBeNull();
    expect(draftOf(memory({ day: '2020-01-01' }), 'letter', TODAY).day).toBe('2020-01-01');
  });

  it('keeps the note optional for a keepsake and needs words and a title', () => {
    const draft = draftOf(undefined, 'moment', TODAY);
    expect(stepProblem('keepsake', draft, TODAY)).toBeNull();
    expect(stepProblem('title', { ...draft, title: '  ' }, TODAY)).toBe('title');
    expect(stepProblem('words', draft, TODAY)).toBe('words');
  });

  it('makes a new letter wait at least one night, and keeps a saved day', () => {
    const letter = { ...draftOf(undefined, 'letter', TODAY), note: 'hi', title: 't' };
    expect(stepProblem('day', letter, TODAY)).toBe('day');
    expect(stepProblem('day', { ...letter, day: TODAY }, TODAY)).toBe('letterDay');
    expect(stepProblem('day', { ...letter, day: firstOpeningDay(TODAY) }, TODAY)).toBeNull();
    expect(stepProblem('day', { ...letter, day: '2025-01-01' }, TODAY, '2025-01-01')).toBeNull();
  });

  it('finds the first step that is missing something', () => {
    const draft = draftOf(undefined, 'letter', TODAY);
    expect(firstProblem(stepsFor('letter', false), draft, TODAY)).toEqual({
      step: 'words',
      problem: 'words',
    });
  });

  it('trims the text and sends a photo only when one was picked', () => {
    const draft = { ...draftOf(undefined, 'moment', TODAY), title: ' Sea ', day: TODAY };
    expect(newMemoryOf(draft)).toEqual({ kind: 'moment', day: TODAY, title: 'Sea', note: '' });
    const photo = { uri: 'file://a.jpg', width: 10, height: 10 };
    expect(newMemoryOf({ ...draft, photo }).photo).toEqual(photo);
    expect(newMemoryOf({ ...draft, photo, kind: 'letter' }).photo).toBeUndefined();
    expect(newMemoryOf({ ...draft, removePhoto: true }).removePhoto).toBe(true);
    expect(newMemoryOf({ ...draft, photo, removePhoto: true }).removePhoto).toBeUndefined();
    expect(newMemoryOf({ ...draft, time: '21:30' }).time).toBe('21:30');
    expect(newMemoryOf({ ...draft, time: '21:30', kind: 'letter' }).time).toBeUndefined();
  });
});

describe('days', () => {
  it('moves by days and months without leaving the month', () => {
    expect(shiftDay('2026-12-31', { days: 1 })).toBe('2027-01-01');
    expect(shiftDay('2026-01-31', { months: 1 })).toBe('2026-02-28');
    expect(shiftDay('2028-02-29', { months: 12 })).toBe('2029-02-28');
    expect(daysUntil('2027-01-01', TODAY)).toBe(7);
    expect(daysUntil('2026-12-24', TODAY)).toBe(-1);
  });
});

describe('letters', () => {
  const later = { kind: 'letter' as const, day: '2027-02-14' };

  it('is locked for the partner, waiting for its writer, then ready', () => {
    expect(letterState(memory({ ...later, locked: true, mine: false }), TODAY)).toBe('locked');
    expect(letterState(memory(later), TODAY)).toBe('waiting');
    expect(letterState(memory({ kind: 'letter' }), TODAY)).toBe('ready');
  });
});

describe('on this day', () => {
  it('takes the same day of earlier years, nearest first, never a locked letter', () => {
    const found = onThisDay(
      [
        memory({ id: 'today' }),
        memory({ id: 'two', day: '2024-12-25' }),
        memory({ id: 'one', day: '2025-12-25' }),
        memory({ id: 'other', day: '2025-12-24' }),
        memory({ id: 'next', day: '2027-12-25' }),
        memory({ id: 'sealed', day: '2025-12-25', locked: true }),
      ],
      TODAY,
    );
    expect(found.map((f) => [f.memory.id, f.years])).toEqual([
      ['one', 1],
      ['two', 2],
    ]);
  });
});

describe('timeline', () => {
  it('lists newest first under month headings, marking a new year', () => {
    const rows = timelineRows([
      memory({ id: 'old', day: '2025-12-01' }),
      memory({ id: 'new', day: '2026-12-20' }),
      memory({ id: 'mid', day: '2026-11-02' }),
    ]);
    expect(rows.map((r) => r.key)).toEqual(['2026-12', 'new', '2026-11', 'mid', '2025-12', 'old']);
    expect(rows.flatMap((r) => (r.type === 'month' ? [r.newYear] : []))).toEqual([
      true,
      false,
      true,
    ]);
  });
});
