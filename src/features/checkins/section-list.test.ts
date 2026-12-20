import {
  isSectionCollapsed,
  moreRows,
  notDoneFirst,
  parseSectionChoices,
  visibleRows,
} from './section-list';

const h = (id: string) => ({ id });

describe('notDoneFirst', () => {
  it('puts done habits last and keeps the order inside each group', () => {
    const out = notDoneFirst([h('a'), h('b'), h('c'), h('d')], new Set(['a', 'c']));
    expect(out.map((x) => x.id)).toEqual(['b', 'd', 'a', 'c']);
  });
});

describe('isSectionCollapsed', () => {
  it('folds a fully done section by itself', () => {
    expect(isSectionCollapsed({}, 's', 3, 3)).toBe(true);
    expect(isSectionCollapsed({}, 's', 2, 3)).toBe(false);
    expect(isSectionCollapsed({}, 's', 0, 0)).toBe(false);
  });

  it('lets the saved choice win either way', () => {
    expect(isSectionCollapsed({ s: false }, 's', 3, 3)).toBe(false);
    expect(isSectionCollapsed({ s: true }, 's', 0, 3)).toBe(true);
  });
});

describe('parseSectionChoices', () => {
  it('reads booleans and drops the rest', () => {
    expect(parseSectionChoices('{"a":true,"b":"x","c":false}')).toEqual({ a: true, c: false });
  });

  it('survives junk', () => {
    expect(parseSectionChoices(null)).toEqual({});
    expect(parseSectionChoices('nope')).toEqual({});
    expect(parseSectionChoices('[1]')).toEqual({});
  });
});

describe('visibleRows and moreRows', () => {
  it('shows a short section whole', () => {
    expect(visibleRows(10, 0)).toBe(10);
    expect(moreRows(10, 0)).toBe(0);
  });

  it('shows 8 of a long section and reveals 5 at a time', () => {
    expect(visibleRows(20, 0)).toBe(8);
    expect(moreRows(20, 0)).toBe(5);
    expect(visibleRows(20, 5)).toBe(13);
    expect(visibleRows(20, 15)).toBe(20);
    expect(moreRows(20, 10)).toBe(2);
  });
});
