import { QueryClient } from '@tanstack/react-query';

import { forgetSpace, isSpaceKey } from './invalidate';
import { queryKeys } from './keys';

describe('isSpaceKey', () => {
  it('matches every per-space kind of that user and space only', () => {
    expect(isSpaceKey(queryKeys.today('u', 's', '2026-12-21'), 'u', 's')).toBe(true);
    expect(isSpaceKey(queryKeys.members('u', 's'), 'u', 's')).toBe(true);
    expect(isSpaceKey(queryKeys.people('u', 's', 'a,b'), 'u', 's')).toBe(true);
    expect(isSpaceKey(queryKeys.members('u', 'other'), 'u', 's')).toBe(false);
    expect(isSpaceKey(queryKeys.members('v', 's'), 'u', 's')).toBe(false);
    expect(isSpaceKey(queryKeys.spaces('u'), 'u', 's')).toBe(false);
    expect(isSpaceKey(queryKeys.profile('u'), 'u', 's')).toBe(false);
  });
});

describe('forgetSpace', () => {
  it('removes that space from the cache and keeps the rest', () => {
    const client = new QueryClient();
    client.setQueryData(queryKeys.today('u', 's', 'd'), { x: 1 });
    client.setQueryData(queryKeys.members('u', 's'), []);
    client.setQueryData(queryKeys.members('u', 'keep'), []);
    client.setQueryData(queryKeys.profile('u'), { name: 'A' });
    void forgetSpace(client, 'u', 's');
    expect(client.getQueryData(queryKeys.today('u', 's', 'd'))).toBeUndefined();
    expect(client.getQueryData(queryKeys.members('u', 's'))).toBeUndefined();
    expect(client.getQueryData(queryKeys.members('u', 'keep'))).toEqual([]);
    expect(client.getQueryData(queryKeys.profile('u'))).toEqual({ name: 'A' });
    client.clear();
  });
});
