import type { Message } from '../types';
import { aroundOf, searchTerm } from './logic';

const at = (id: string, created_at: string) => ({ id, created_at }) as Message;

describe('searchTerm', () => {
  it('trims the words', () => expect(searchTerm('  قهوة ')).toBe('قهوة'));
  it('waits for two letters', () => {
    expect(searchTerm('')).toBeNull();
    expect(searchTerm(' a ')).toBeNull();
    expect(searchTerm('ab')).toBe('ab');
  });
  it('does not count harakat as letters', () => expect(searchTerm('قَ')).toBeNull());
  it('refuses a very long search', () => expect(searchTerm('a'.repeat(101))).toBeNull());
});

describe('aroundOf', () => {
  it('joins both sides newest first without repeating one', () => {
    const hit = at('b', '2026-12-02T10:00:00Z');
    const older = [hit, at('a', '2026-12-01T10:00:00Z')];
    const newer = [hit, at('c', '2026-12-03T10:00:00Z')];
    expect(aroundOf(older, newer).map((m) => m.id)).toEqual(['c', 'b', 'a']);
  });
});
