import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { loadMoodMonth } from './api';
import { monthRange, type Month } from './logic';

/** One month of the mood log. Memory only; the key sits under the statuses, so Realtime reloads it. */
export function useMoodMonth(spaceId: string, month: Month) {
  const userId = useSession().session?.user.id ?? '';
  const { first, last } = monthRange(month);
  const query = useQuery({
    queryKey: queryKeys.moodMonth(userId, spaceId, first),
    queryFn: async () => unwrap(await loadMoodMonth(spaceId, first, last)),
    enabled: !!userId,
    ...cacheOptions('status'),
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
  return { rows: query.data, error: errorText(query.error), retry: () => void query.refetch() };
}
