import type { Message } from '../types';
import { visibleStars, withStar } from './logic';

const message = (id: string, deleted: string | null = null) =>
  ({ id, deleted_at: deleted }) as Message;

describe('starred messages', () => {
  it('puts a new star at the top, once', () => {
    const list = [message('a'), message('b')];
    expect(withStar(list, message('b'), true).map((m) => m.id)).toEqual(['b', 'a']);
  });

  it('takes a star away', () => {
    expect(withStar([message('a')], message('a'), false)).toEqual([]);
  });

  it('leaves out unsent messages and ones I deleted for me', () => {
    const list = [message('a'), message('b', '2026-12-24T10:00:00Z'), message('c')];
    expect(visibleStars(list, ['c']).map((m) => m.id)).toEqual(['a']);
  });
});
