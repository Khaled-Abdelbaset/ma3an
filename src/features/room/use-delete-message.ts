import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';
import { PRIVATE_META } from '@/lib/query/policy';

const NONE: string[] = [];

/** Written by `delete-message.ts`; never fetched. Memory only, like the rest of the Room. */
export function useHiddenIds(userId: string, spaceId: string): string[] {
  const hidden = useQuery({
    queryKey: queryKeys.roomHidden(userId, spaceId),
    queryFn: () => NONE,
    enabled: false,
    gcTime: Infinity,
    meta: PRIVATE_META,
    placeholderData: undefined,
  });
  return hidden.data ?? NONE;
}
