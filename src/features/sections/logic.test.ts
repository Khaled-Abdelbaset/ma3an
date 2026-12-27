import {
  appendPositions,
  canDeleteSection,
  changedPositions,
  compareHabits,
  compareSections,
  moveSection,
  moveTargets,
  nextPosition,
  sectionErrorMessage,
  sectionLabel,
  validateSectionTitle,
} from './logic';

const s = (id: string, position: number) => ({ id, position });
const h = (id: string, position: number, created_at: string) => ({ id, position, created_at });

describe('validateSectionTitle', () => {
  it('rejects empty and blank titles', () => {
    expect(validateSectionTitle('')).not.toBeNull();
    expect(validateSectionTitle('   ')).not.toBeNull();
  });
  it('accepts 1 to 60 characters after trimming', () => {
    expect(validateSectionTitle(' الصباح ')).toBeNull();
    expect(validateSectionTitle('ا'.repeat(60))).toBeNull();
    expect(validateSectionTitle('ا'.repeat(61))).not.toBeNull();
  });
});

describe('ordering', () => {
  it('breaks equal section positions by id, the same on every device', () => {
    const list = [s('b', 1), s('a', 1), s('c', 0)];
    expect([...list].sort(compareSections).map((x) => x.id)).toEqual(['c', 'a', 'b']);
  });
  it('breaks equal habit positions by creation time, then id', () => {
    const list = [
      h('z', 2, '2026-01-01T10:00:02Z'),
      h('y', 2, '2026-01-01T10:00:01Z'),
      h('x', 1, '2026-01-01T10:00:09Z'),
    ];
    expect([...list].sort(compareHabits).map((x) => x.id)).toEqual(['x', 'y', 'z']);
  });
  it('nextPosition is one after the highest, or 0 when empty', () => {
    expect(nextPosition([])).toBe(0);
    expect(nextPosition([{ position: 0 }, { position: 4 }])).toBe(5);
  });
});

describe('moveSection', () => {
  const list = [s('a', 0), s('b', 1), s('c', 2)];
  it('moves down and renumbers', () => {
    expect(moveSection(list, 'a', 1)?.map((x) => [x.id, x.position])).toEqual([
      ['b', 0],
      ['a', 1],
      ['c', 2],
    ]);
  });
  it('moves up', () => {
    expect(moveSection(list, 'c', -1)?.map((x) => x.id)).toEqual(['a', 'c', 'b']);
  });
  it('returns null at the edges or for an unknown id', () => {
    expect(moveSection(list, 'a', -1)).toBeNull();
    expect(moveSection(list, 'c', 1)).toBeNull();
    expect(moveSection(list, 'nope', 1)).toBeNull();
  });
  it('repairs duplicate positions by renumbering', () => {
    const dup = [s('a', 1), s('b', 1), s('c', 1)];
    expect(moveSection(dup, 'c', -1)?.map((x) => [x.id, x.position])).toEqual([
      ['a', 0],
      ['c', 1],
      ['b', 2],
    ]);
  });
});

describe('changedPositions', () => {
  it('lists only sections whose position changed', () => {
    const before = [s('a', 0), s('b', 1), s('c', 2)];
    const after = moveSection(before, 'b', 1)!;
    expect(changedPositions(before, after).map((x) => x.id)).toEqual(['c', 'b']);
  });
});

describe('delete rules', () => {
  it('keeps at least one section', () => {
    expect(canDeleteSection(1)).toBe(false);
    expect(canDeleteSection(2)).toBe(true);
  });
  it('lists move targets without the deleted section, in order', () => {
    expect(moveTargets([s('b', 1), s('a', 0), s('c', 2)], 'b').map((x) => x.id)).toEqual([
      'a',
      'c',
    ]);
  });
  it('appends moved habits after existing ones keeping their relative order', () => {
    const incoming = [h('p2', 5, '2026-01-02T00:00:00Z'), h('p1', 1, '2026-01-01T00:00:00Z')];
    expect(appendPositions(incoming, [{ position: 0 }, { position: 3 }])).toEqual([
      { id: 'p1', position: 4 },
      { id: 'p2', position: 5 },
    ]);
  });
});

describe('sectionErrorMessage', () => {
  it('maps known codes and falls back', () => {
    expect(sectionErrorMessage({ code: '42501' })).toContain('مينفعش');
    expect(sectionErrorMessage({ code: '23503' })).toContain('عادات');
    expect(sectionErrorMessage({})).toContain('حصلت حاجة غريبة');
  });
});

describe('sectionLabel', () => {
  const translate = () => 'General';
  it('shows the translated label for the default section', () => {
    expect(sectionLabel({ title: 'عام', is_default: true }, translate)).toBe('General');
    // The stored title is only a fallback: the flag decides.
    expect(sectionLabel({ title: 'anything', is_default: true }, translate)).toBe('General');
  });
  it('shows the typed title once the default is renamed or for a user section', () => {
    expect(sectionLabel({ title: 'الصباح', is_default: false }, translate)).toBe('الصباح');
    expect(sectionLabel({ title: 'عام', is_default: false }, translate)).toBe('عام');
  });
  it('falls back to the stored word for rows without the flag', () => {
    expect(sectionLabel({ title: 'عام' }, translate)).toBe('General');
    expect(sectionLabel({ title: 'Morning' }, translate)).toBe('Morning');
  });
});
