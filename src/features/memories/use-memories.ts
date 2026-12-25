import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { useLocalDay } from '@/features/dates/use-dates';
import { toLocalDateString } from '@/lib/date';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';

import { deleteMemory, loadMemories, newAttempt, saveMemory, type Attempt } from './api';
import type { MemoriesData, NewMemory } from './types';

/** How often to ask for a letter whose day has come here but not yet on the server. */
const WAIT_MS = 60_000;

/** The Memory Tree of one Room, in memory only (the phone's copy is behind it). */
export function useMemories(spaceId: string): MemoriesData {
  const userId = useSession().session?.user.id ?? '';
  const today = useLocalDay();
  const client = useQueryClient();
  const [failed, setFailed] = useState<string | null>(null);
  const attempts = useRef(new Map<string, Attempt>());

  const query = useQuery({
    queryKey: queryKeys.roomMemories(userId, spaceId),
    queryFn: () => loadMemories(spaceId),
    enabled: !!userId && !!spaceId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
    refetchInterval: (q) =>
      q.state.data?.memories.some((m) => m.locked && m.day <= toLocalDateString())
        ? WAIT_MS
        : false,
  });
  const { refetch } = query;

  // A letter may open at midnight.
  useEffect(() => {
    if (userId && spaceId) void refetch();
  }, [today, userId, spaceId, refetch]);

  async function done(error: string | null): Promise<boolean> {
    setFailed(error);
    if (error !== null) return false;
    await client.invalidateQueries({ queryKey: queryKeys.roomMemories(userId, spaceId) });
    return true;
  }

  async function save(input: NewMemory, id?: string): Promise<boolean> {
    setFailed(null);
    const key = JSON.stringify([id, input]);
    const attempt = attempts.current.get(key) ?? newAttempt();
    if (id) attempt.id = id;
    attempts.current.set(key, attempt);
    const { error } = await saveMemory(spaceId, input, attempt, !!id);
    if (error === null) attempts.current.delete(key);
    return done(error);
  }

  return {
    memories: query.data?.memories ?? [],
    loading: query.isLoading,
    error: failed ?? query.data?.error ?? null,
    add: (input) => save(input),
    update: (id, input) => save(input, id),
    remove: async (id) => {
      setFailed(null);
      return done((await deleteMemory(spaceId, id)).error);
    },
    reload: () => {
      setFailed(null);
      void refetch();
    },
  };
}
