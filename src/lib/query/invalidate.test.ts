import { QueryClient } from '@tanstack/react-query';

import { forgetSpace, forgetSpaceLater, invalidateSpaceData, isSpaceKey } from './invalidate';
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

describe('invalidateSpaceData', () => {
  it('marks today, sections and the list of that space stale, and nothing else', async () => {
    const client = new QueryClient();
    client.setQueryData(queryKeys.today('u', 's', 'd'), {});
    client.setQueryData(queryKeys.sections('u', 's'), []);
    client.setQueryData(queryKeys.spaces('u'), []);
    client.setQueryData(queryKeys.members('u', 's'), []);
    client.setQueryData(queryKeys.sections('u', 'other'), []);
    await invalidateSpaceData(client, 'u', 's');
    const stale = (key: readonly unknown[]) => client.getQueryState(key)?.isInvalidated;
    expect(stale(queryKeys.today('u', 's', 'd'))).toBe(true);
    expect(stale(queryKeys.sections('u', 's'))).toBe(true);
    expect(stale(queryKeys.spaces('u'))).toBe(true);
    expect(stale(queryKeys.members('u', 's'))).toBe(false);
    expect(stale(queryKeys.sections('u', 'other'))).toBe(false);
    client.clear();
  });
});

describe('forgetSpaceLater', () => {
  it('waits before it removes the entries', () => {
    jest.useFakeTimers();
    const client = new QueryClient();
    client.setQueryData(queryKeys.members('u', 's'), []);
    forgetSpaceLater(client, 'u', 's', 500);
    expect(client.getQueryData(queryKeys.members('u', 's'))).toEqual([]);
    jest.advanceTimersByTime(600);
    expect(client.getQueryData(queryKeys.members('u', 's'))).toBeUndefined();
    jest.useRealTimers();
    client.clear();
  });
});
