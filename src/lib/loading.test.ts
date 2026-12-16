import { keepPrevious, loadState } from './loading';

describe('loadState', () => {
  it('shows a skeleton on the first load', () => {
    expect(loadState({ hasData: false, loading: true })).toBe('skeleton');
  });
  it('shows content when loaded', () => {
    expect(loadState({ hasData: true, loading: false })).toBe('content');
  });
  it('keeps content while reloading', () => {
    expect(loadState({ hasData: true, loading: true })).toBe('refreshing');
  });
  it('reports an error only when there is nothing to show', () => {
    expect(loadState({ hasData: false, loading: false, error: true })).toBe('error');
    expect(loadState({ hasData: true, loading: false, error: true })).toBe('content');
  });
  it('is a skeleton before the first request starts', () => {
    expect(loadState({ hasData: false, loading: false })).toBe('skeleton');
  });
});

describe('keepPrevious', () => {
  it('prefers the new value', () => {
    expect(keepPrevious([2], [1])).toEqual([2]);
  });
  it('keeps the old value while the new one is empty', () => {
    expect(keepPrevious(undefined, [1])).toEqual([1]);
    expect(keepPrevious(null, [1])).toEqual([1]);
  });
  it('keeps falsy but real values', () => {
    expect(keepPrevious(0, 5)).toBe(0);
    expect(keepPrevious([], [1])).toEqual([]);
  });
});
