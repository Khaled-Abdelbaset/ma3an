import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { queryKeys } from '@/lib/query/keys';
import { cacheOptions } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { getHabit } from './api';

/**
 * One habit for the edit form. Always read from the server and dropped as soon as the screen
 * closes (`gcTime: 0`): a form's fields are filled once from this value, so it must never be an
 * old copy.
 */
export function useHabit(habitId: string) {
  const query = useQuery({
    queryKey: queryKeys.habit(habitId),
    queryFn: async () => unwrap(await getHabit(habitId)),
    enabled: !!habitId,
    ...cacheOptions('habit'),
    gcTime: 0,
    refetchOnMount: 'always',
    placeholderData: undefined,
  });
  const { refetch } = query;
  const reload = useCallback(async () => {
    await refetch();
  }, [refetch]);
  return { habit: query.data ?? null, error: errorText(query.error), reload };
}
