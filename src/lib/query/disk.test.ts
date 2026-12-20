import type { PersistedClient } from '@tanstack/react-query-persist-client';

import { isSignedLink, pruneExpired, selectForDisk, stripSignedLinks } from './disk';

const NOW = new Date(2026, 11, 21, 10, 0, 0);
const SIGNED = 'https://x.supabase.co/storage/v1/object/sign/avatars/a.jpg?token=abc';

function entry(
  queryKey: unknown[],
  data: unknown,
  extra: Record<string, unknown> = {},
  at = NOW.getTime(),
) {
  return {
    queryKey,
    queryHash: JSON.stringify(queryKey),
    state: { data, dataUpdatedAt: at, status: 'success', ...extra },
    ...(extra.meta ? { meta: extra.meta } : {}),
  };
}

function client(queries: unknown[]): PersistedClient {
  return {
    timestamp: NOW.getTime(),
    buster: 'b',
    clientState: { mutations: [{ mutationKey: ['x'] }], queries },
  } as unknown as PersistedClient;
}

describe('stripSignedLinks', () => {
  it('turns a signed avatarUrl into null and keeps a Google link', () => {
    const out = stripSignedLinks({
      members: [
        { name: 'A', avatarUrl: SIGNED },
        { name: 'B', avatarUrl: 'https://lh3.googleusercontent.com/a' },
      ],
    });
    expect(out.members[0].avatarUrl).toBeNull();
    expect(out.members[1].avatarUrl).toBe('https://lh3.googleusercontent.com/a');
  });

  it('drops a signed link under any other key', () => {
    expect(stripSignedLinks({ avatars: { u1: SIGNED, u2: 'https://g/x' } })).toEqual({
      avatars: { u2: 'https://g/x' },
    });
  });

  it('does not change plain data', () => {
    const data = { a: 1, b: ['x', null], c: { d: true } };
    expect(stripSignedLinks(data)).toEqual(data);
  });

  it('recognises a signed link only', () => {
    expect(isSignedLink(SIGNED)).toBe(true);
    expect(isSignedLink('https://x.supabase.co/storage/v1/object/public/a.jpg')).toBe(false);
    expect(isSignedLink(3)).toBe(false);
  });
});

describe('selectForDisk', () => {
  it('writes only allowlisted, successful, non-private queries and no mutations', () => {
    const out = selectForDisk(
      client([
        entry(['spaces', 'u1'], [{ id: 's' }]),
        entry(['room', 'u1', 's1'], ['secret']),
        entry(['photo', 'p'], SIGNED),
        entry(['members', 'u1', 's1'], [], { meta: { private: true } }),
        entry(['profile', 'u1'], { name: 'A' }, { status: 'error' }),
        entry(['today', 'u1', 's1', '2026-12-20'], {}),
        entry(['today', 'u1', 's1', '2026-12-21'], {}),
      ]),
      NOW,
    );
    expect(out.clientState.queries.map((q) => q.queryKey)).toEqual([
      ['spaces', 'u1'],
      ['today', 'u1', 's1', '2026-12-21'],
    ]);
    expect(out.clientState.mutations).toEqual([]);
  });

  it('removes signed links from what it writes', () => {
    const out = selectForDisk(
      client([entry(['spaces', 'u1'], [{ members: [{ avatarUrl: SIGNED }] }])]),
      NOW,
    );
    expect(JSON.stringify(out)).not.toContain('token=abc');
  });
});

describe('pruneExpired', () => {
  it('drops entries past their maxAge and keeps fresh ones', () => {
    const day = 24 * 60 * 60 * 1000;
    const out = pruneExpired(
      client([
        entry(['spaces', 'u1'], [], {}, NOW.getTime() - 6 * day),
        entry(['spaces', 'u2'], [], {}, NOW.getTime() - 8 * day),
        entry(['today', 'u1', 's1', '2026-12-21'], {}, {}, NOW.getTime() - 2 * day),
      ]),
      NOW,
    );
    expect(out.clientState.queries.map((q) => q.queryKey[1])).toEqual(['u1']);
  });

  it('drops a key that is no longer allowed even if young', () => {
    const out = pruneExpired(client([entry(['room', 'u', 's'], ['x'])]), NOW);
    expect(out.clientState.queries).toEqual([]);
  });
});
