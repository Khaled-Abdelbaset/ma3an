import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Avatar, Button, Icon } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { usePeopleState } from '@/features/checkins/use-people';
import { displayName } from '@/features/checkins/people';
import { describeStatus } from '@/features/status/describe';
import { showing } from '@/features/status/logic';
import { useStatuses } from '@/features/status/use-statuses';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';
import { queryKeys } from '@/lib/query/keys';
import { spaceAccent } from '@/lib/space-accent';

import type { MyRoom } from '../my-room';
import { useMyRoom } from '../use-my-room';

/**
 * MA3-322: the way into the Room, at the top of home: none yet (create or join), waiting for the
 * partner, or paired. Nothing shows until it is known, so it never flashes "no Room".
 */
export function RoomCard() {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const { data: room, refetch } = useMyRoom();
  const accent = spaceAccent('couple', theme);
  const surface = [styles.card, { backgroundColor: accent.soft, borderColor: accent.main }];
  const go = (path: string) => router.push(path as Href);

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  if (room === undefined) return null;
  if (room) return <MyRoomCard room={room} surface={surface} />;

  return (
    <View style={surface}>
      <View style={styles.center}>
        <View style={[styles.badge, { backgroundColor: theme.surface }]}>
          <Icon name="home-heart" size={32} color="coupleText" />
        </View>
        <AppText variant="heading" accessibilityRole="header" style={styles.centered}>
          {t('roomCard.title')}
        </AppText>
        <AppText variant="caption" style={styles.centered}>
          {t('roomCard.noneHint')}
        </AppText>
      </View>
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button title={t('roomCard.create')} onPress={() => go('/room-new')} />
        </View>
        <View style={styles.action}>
          <Button title={t('roomCard.join')} variant="secondary" onPress={() => go('/room-join')} />
        </View>
      </View>
    </View>
  );
}

function MyRoomCard({ room, surface }: { room: MyRoom; surface: object[] }) {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const client = useQueryClient();
  const userId = useSession().session?.user.id ?? '';
  const { names } = usePeopleState(
    [userId, ...(room.partnerId ? [room.partnerId] : [])].filter(Boolean),
    userId,
    room.id,
  );
  const waiting = !room.partnerId;
  const partnerName = room.partnerId ? displayName(room.partnerId, names) : '';
  const go = (path: string) => router.push(path as Href);

  const { rows, now } = useStatuses(waiting ? null : room.id);
  const active = showing(rows, now).find((row) => row.user_id === room.partnerId);
  const status = active ? describeStatus(active, t) : null;
  const statusText = status
    ? `${status.emoji} ${t('roomCard.theirStatus', { name: partnerName, status: status.label })}`
    : null;

  // Home has no live updates for statuses, so ask again each time it comes to the front.
  useFocusEffect(
    useCallback(() => {
      void client.invalidateQueries({ queryKey: queryKeys.statuses(userId, room.id) });
    }, [client, userId, room.id]),
  );

  const faces = (
    <View style={styles.faces}>
      <View style={[styles.face, { borderColor: theme.coupleSoft }]}>
        <Avatar name={displayName(userId, names)} uri={names.avatars?.[userId]} size={56} />
      </View>
      {room.partnerId ? (
        <View style={[styles.face, styles.second, { borderColor: theme.coupleSoft }]}>
          <Avatar name={partnerName} uri={names.avatars?.[room.partnerId]} size={56} />
        </View>
      ) : (
        <View
          style={[
            styles.face,
            styles.second,
            styles.empty,
            { borderColor: theme.coupleText, backgroundColor: theme.surface },
          ]}
        >
          <Icon name="heart-outline" size={28} color="coupleText" />
        </View>
      )}
    </View>
  );

  if (waiting) {
    // The Room settings (and leaving) are inside the Room, so it stays reachable while alone.
    return (
      <View style={surface}>
        <View style={styles.center}>
          {faces}
          <AppText variant="heading" accessibilityRole="header" style={styles.centered}>
            {t('roomCard.ready')}
          </AppText>
          <AppText variant="caption" style={styles.centered}>
            {t('roomCard.needsOne')}
          </AppText>
        </View>
        <Button title={t('roomCard.invite')} onPress={() => go(`/spaces/${room.id}/invite`)} />
        <Button
          title={t('roomCard.open')}
          variant="ghost"
          onPress={() => go(`/spaces/${room.id}/room`)}
        />
      </View>
    );
  }

  const title = t('roomCard.paired', { name: partnerName });
  return (
    <Pressable
      onPress={() => go(`/spaces/${room.id}/room`)}
      accessibilityRole="button"
      accessibilityLabel={[title, statusText, t('roomCard.enter')].filter(Boolean).join('. ')}
      style={({ pressed }) => [...surface, styles.center, pressed && styles.pressed]}
    >
      {faces}
      <AppText variant="heading" numberOfLines={1} style={styles.centered}>
        {title}
      </AppText>
      <AppText variant="caption" style={styles.centered}>
        {t('roomCard.ourPlace')}
      </AppText>
      {statusText ? (
        <View style={[styles.chip, { backgroundColor: theme.surface }]}>
          <AppText variant="caption" color="coupleText" numberOfLines={1}>
            {statusText}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.xl,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.snug,
  },
  center: { alignItems: 'center', gap: Spacing.one },
  centered: { textAlign: 'center' },
  pressed: { opacity: 0.85 },
  faces: { flexDirection: 'row', marginBottom: Spacing.one },
  face: { borderWidth: 3, borderRadius: 31 },
  second: { marginStart: -Spacing.three },
  empty: {
    width: 62,
    height: 62,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    maxWidth: '100%',
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.snug,
    paddingVertical: Spacing.one,
    marginTop: Spacing.one,
  },
  actions: { flexDirection: 'row', gap: Spacing.two },
  action: { flex: 1 },
});
