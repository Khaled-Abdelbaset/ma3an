import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions } from '@/lib/query/policy';
import { errorText, unwrap } from '@/lib/query/unwrap';

import { resolveBackground } from './appearance';
import { getAppearance, getPhotoUrl } from './api';

/**
 * F17: a space's title and background, shared and kept live (the Realtime bridge refreshes it
 * when any member changes it). `photoUrl` is a signed link for the private photo, kept in
 * memory only because a link expires; it is fetched again when the path changes.
 */
export function useSpaceAppearance(spaceId: string) {
  const { session } = useSession();
  const userId = session?.user.id;
  const query = useQuery({
    queryKey: queryKeys.appearance(userId ?? '', spaceId),
    queryFn: async () => unwrap(await getAppearance(spaceId)),
    enabled: !!userId,
    ...cacheOptions('appearance'),
  });
  const { refetch } = query;
  const appearance = query.data ?? null;

  const path = appearance?.path ?? null;
  const photo = useQuery({
    queryKey: queryKeys.photo(path ?? ''),
    queryFn: () => getPhotoUrl(path as string),
    enabled: !!path,
    ...cacheOptions('photo'),
  });

  const reload = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const background = resolveBackground(appearance?.color, appearance?.path);
  return {
    appearance,
    background,
    photoUrl: path ? (photo.data ?? null) : null,
    error: errorText(query.error),
    /** True once the first answer (or failure) is in, so a screen can wait for its hero. */
    settled: !query.isPending,
    reload,
  };
}
