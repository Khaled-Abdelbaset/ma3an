import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { displayName } from '@/features/checkins/people';
import { usePeopleState } from '@/features/checkins/use-people';
import { useTranslation } from '@/i18n';

import { useMyRoom } from './use-my-room';

/**
 * Who is in the Room, for the Room's screens. Anything that is not my Room (an old link, or I
 * left) goes home; the database refuses it anyway.
 */
export function useCoupleRoom(spaceId: string) {
  const router = useRouter();
  const { t } = useTranslation();
  const userId = useSession().session?.user.id;
  const { data: room } = useMyRoom();
  const mine = room?.id === spaceId ? room : undefined;
  const partnerId = mine?.partnerId ?? undefined;
  const { names } = usePeopleState(
    userId ? [userId, ...(partnerId ? [partnerId] : [])] : [],
    userId,
    spaceId,
  );

  const gone = room !== undefined && room?.id !== spaceId;
  // Only the screen on top moves away: the board stays underneath the chat.
  useFocusEffect(
    useCallback(() => {
      if (gone) router.replace('/' as Href);
    }, [gone, router]),
  );

  return {
    userId,
    /** The board and chat screens show the statuses for this type: a Room is always for two. */
    space: mine ? { id: mine.id, type: 'couple' as const } : undefined,
    partnerId,
    /** My nickname for the partner, else their name. */
    partnerName: partnerId ? displayName(partnerId, names) : t('common.member'),
    myName: userId ? displayName(userId, names) : t('common.member'),
    roomName: mine?.name ?? null,
    partnerAvatar: partnerId ? names.avatars?.[partnerId] : undefined,
    myAvatar: userId ? names.avatars?.[userId] : undefined,
    /** The name on their own profile, whatever I call them. */
    partnerRealName: partnerId ? (names.profiles[partnerId] ?? '') : '',
    /** My nickname for them as saved, or empty. */
    partnerNickname: partnerId ? (names.nicknames[partnerId] ?? '') : '',
    alone: !!mine && !partnerId,
  };
}
