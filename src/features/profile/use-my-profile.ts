import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session-provider';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions } from '@/lib/query/policy';
import { unwrap } from '@/lib/query/unwrap';

import { loadMyProfile } from './api';
import { resolveAvatarUrl } from './avatar-api';
import { avatarSource } from './logic';

/**
 * My profile row, fetched once and shared by Home, the profile screen and the avatar (it used to
 * be requested twice, once per hook). `undefined` until the first answer.
 */
export function useMyProfile() {
  const { session } = useSession();
  const userId = session?.user.id;
  return useQuery({
    queryKey: queryKeys.profile(userId ?? ''),
    queryFn: async () => unwrap(await loadMyProfile(userId as string)),
    enabled: !!userId,
    ...cacheOptions('profile'),
  });
}

/** My profile name from the `profiles` row (null until loaded, then from the last copy at once). */
export function useMyProfileName(): string | null {
  return useMyProfile().data?.name ?? null;
}

/** A link my avatar can draw (Google photo or signed link), or null for initials. */
export function useMyAvatarUrl(): string | null {
  const source = useMyProfile().data?.avatarUrl ?? null;
  const own = avatarSource(source);
  const query = useQuery({
    queryKey: queryKeys.avatar(source),
    queryFn: () => resolveAvatarUrl(source),
    enabled: own.kind === 'path',
    ...cacheOptions('avatar'),
  });
  // A plain link (Google) needs no request, so it is drawn on the first frame.
  if (own.kind === 'url') return own.url;
  return query.data ?? null;
}
