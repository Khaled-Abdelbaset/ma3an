import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { displayName } from '@/features/checkins/people';
import { usePeopleState } from '@/features/checkins/use-people';
import { useSpaceMembers } from '@/features/spaces/use-members';
import { useSpaces } from '@/features/spaces/use-spaces';
import { useTranslation } from '@/i18n';

/**
 * Who is in the Room, for the Room's screens. Only a couple space has one; the database refuses
 * everyone else, so a wrong link just goes back to the space.
 */
export function useCoupleRoom(spaceId: string) {
  const router = useRouter();
  const { t } = useTranslation();
  const userId = useSession().session?.user.id;
  const { members, confirmed } = useSpaceMembers(spaceId);
  const { spaces, loading: spacesLoading } = useSpaces();
  const space = spaces.find((s) => s.id === spaceId);
  const partnerId = members.find((m) => m.userId !== userId)?.userId;
  const { names } = usePeopleState(
    members.map((m) => m.userId),
    userId,
    spaceId,
  );

  // Not a couple space, or it vanished from my list while open (deleted, or I left).
  const wasListed = useRef(false);
  const gone = space !== undefined && space.type !== 'couple';
  useEffect(() => {
    if (space) wasListed.current = true;
  }, [space]);
  // Only the screen on top moves away: the board stays underneath the chat.
  useFocusEffect(
    useCallback(() => {
      if (gone) router.replace(`/spaces/${spaceId}` as Href);
      else if (!space && wasListed.current && !spacesLoading) router.replace('/' as Href);
    }, [gone, space, spacesLoading, spaceId, router]),
  );

  return {
    userId,
    space,
    partnerId,
    /** My nickname for the partner, else their name. */
    partnerName: partnerId ? displayName(partnerId, names) : t('common.member'),
    partnerAvatar: partnerId ? names.avatars?.[partnerId] : undefined,
    alone: confirmed && !partnerId,
  };
}
