/* eslint-disable @typescript-eslint/no-require-imports -- Node modules, no @types/node in this app */
import { EMOJIS, byTarget, nextBurst, tally, toggled, withMine, type Reaction } from './logic';

const nodeFs = require('fs') as { readFileSync(path: string, encoding: string): string };

function row(user: string, type: string, target: string, emoji: string | null): Reaction {
  return {
    id: `${user}-${target}`,
    space_id: 's',
    user_id: user,
    target_type: type,
    target_id: target,
    emoji,
    created_at: '2026-12-26T10:00:00Z',
    updated_at: '2026-12-26T10:00:00Z',
    pushed_at: null,
  };
}

describe('reactions', () => {
  it('groups by target, mine apart from theirs, without removed ones', () => {
    const map = byTarget(
      [
        row('me', 'message', '1', '❤️'),
        row('you', 'message', '1', '😂'),
        row('you', 'status', '1', '🎉'),
        row('me', 'message', '2', null),
      ],
      'me',
    );
    expect(map.get('message:1')).toEqual({ mine: '❤️', theirs: '😂' });
    expect(map.get('status:1')).toEqual({ mine: null, theirs: '🎉' });
    expect(map.has('message:2')).toBe(false);
  });

  it('takes a reaction back when the same one is picked again', () => {
    expect(toggled(null, '❤️')).toBe('❤️');
    expect(toggled('👍', '❤️')).toBe('❤️');
    expect(toggled('❤️', '❤️')).toBeNull();
  });

  it('floats the emoji that was picked, and nothing when one is taken back', () => {
    const first = nextBurst(null, null, '😂');
    expect(first).toEqual({ id: 1, emoji: '😂' });
    const second = nextBurst(first, '😂', '😢');
    expect(second).toEqual({ id: 2, emoji: '😢' });
    expect(nextBurst(second, '😢', '😢')).toBe(second);
    expect(nextBurst(null, '❤️', '❤️')).toBeNull();
  });

  it('writes my choice into the cache and leaves the others', () => {
    const target = { type: 'message', id: '1' } as const;
    const rows = [row('me', 'message', '1', '❤️'), row('you', 'message', '1', '😂')];
    const changed = withMine(rows, 'me', 's', target, '👍', '2026-12-26T11:00:00Z');
    expect(byTarget(changed, 'me').get('message:1')).toEqual({ mine: '👍', theirs: '😂' });
    const removed = withMine(changed, 'me', 's', target, null, '2026-12-26T11:00:00Z');
    expect(removed).toEqual([rows[1]]);
  });

  it('offers exactly the set the database accepts', () => {
    const sql = nodeFs.readFileSync(
      'supabase/migrations/20261226120100_add_set_reaction.sql',
      'utf8',
    );
    const list = /p_emoji not in \(([^)]*)\)/.exec(sql)?.[1];
    expect(list?.match(/'[^']+'/g)?.map((s) => s.slice(1, -1))).toEqual([...EMOJIS]);
  });
});

it('puts both reactions together, one emoji once', () => {
  expect(tally({ mine: null, theirs: null })).toEqual({ total: 0, emojis: [] });
  expect(tally({ mine: '😂', theirs: '❤️' })).toEqual({
    total: 2,
    emojis: [
      { emoji: '❤️', count: 1 },
      { emoji: '😂', count: 1 },
    ],
  });
  expect(tally({ mine: '❤️', theirs: '❤️' })).toEqual({
    total: 2,
    emojis: [{ emoji: '❤️', count: 2 }],
  });
});
