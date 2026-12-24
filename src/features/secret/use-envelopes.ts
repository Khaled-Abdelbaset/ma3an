import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { loadEnvelopes, subscribeToEnvelopes, type EnvelopeRow } from './api';

/** The opened/removed state of the Room's secrets, by message id. Memory only, never on disk. */
export function useEnvelopes(spaceId: string): Map<string, EnvelopeRow> {
  const userId = useSession().session?.user.id ?? '';
  const client = useQueryClient();
  const envelopes = useQuery({
    queryKey: ['room', userId, spaceId, 'secrets'] as const,
    queryFn: async () => unwrap(await loadEnvelopes(spaceId)),
    enabled: !!userId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });

  useEffect(() => {
    if (!userId) return;
    return subscribeToEnvelopes(spaceId, () => {
      void client.invalidateQueries({ queryKey: ['room', userId, spaceId, 'secrets'] });
    });
  }, [client, userId, spaceId]);

  return useMemo(
    () => new Map((envelopes.data ?? []).map((row) => [row.message_id, row])),
    [envelopes.data],
  );
}
