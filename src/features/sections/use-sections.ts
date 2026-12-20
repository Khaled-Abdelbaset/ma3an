import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { listSections, type Section } from './api';

/**
 * The sections of one space, shared by the sections screen and the habit form (whose section
 * picker used to pop in after its own request). Opens from the last copy; the Realtime bridge
 * refreshes it when habits change and the screens call `reload` after their own writes.
 */
export function useSections(spaceId: string) {
  const { session } = useSession();
  const userId = session?.user.id;
  const query = useQuery({
    queryKey: queryKeys.sections(userId ?? '', spaceId),
    queryFn: async () => unwrap(await listSections(spaceId)),
    enabled: !!userId && !!spaceId,
    ...cacheOptions('sections'),
  });
  const { refetch } = query;
  const reload = useCallback(async () => {
    await refetch();
  }, [refetch]);
  return {
    sections: (query.data as Section[] | undefined) ?? null,
    error: errorText(query.error),
    reload,
  };
}
