import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Avatar, Button, Icon, IconButton } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { usePeopleState } from '@/features/checkins/use-people';
import { displayName } from '@/features/checkins/people';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';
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
      <View style={styles.row}>
        <View style={[styles.badge, { backgroundColor: theme.surface }]}>
          <Icon name="heart-outline" size={28} color="coupleText" />
        </View>
        <View style={styles.text}>
          <AppText variant="heading" accessibilityRole="header">
            {t('roomCard.title')}
          </AppText>
          <AppText variant="caption">{t('roomCard.noneHint')}</AppText>
        </View>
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
  const userId = useSession().session?.user.id;
  const { names } = usePeopleState(
    userId ? [userId, ...(room.partnerId ? [room.partnerId] : [])] : [],
    userId,
    room.id,
  );
  const partnerName = room.partnerId ? displayName(room.partnerId, names) : '';
  const waiting = !room.partnerId;
  const title = waiting ? t('roomCard.title') : t('roomCard.paired', { name: partnerName });
  const hint = waiting ? t('roomCard.waiting') : t('roomCard.enter');
  const go = (path: string) => router.push(path as Href);

  // One line: the way in (the code while waiting), then the Room settings.
  return (
    <View style={[...surface, styles.row]}>
      <Pressable
        onPress={() => go(`/spaces/${room.id}/${waiting ? 'invite' : 'room'}`)}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${hint}`}
        style={({ pressed }) => [styles.row, styles.main, pressed && styles.pressed]}
      >
        {waiting ? (
          <View style={[styles.badge, { backgroundColor: theme.surface }]}>
            <Icon name="heart-outline" size={28} color="coupleText" />
          </View>
        ) : (
          <Avatar name={partnerName} uri={names.avatars?.[room.partnerId ?? '']} size={52} />
        )}
        <View style={styles.text}>
          <AppText variant="heading" numberOfLines={1}>
            {title}
          </AppText>
          <AppText variant="caption">{hint}</AppText>
          {waiting ? (
            <AppText variant="caption" color="textSecondary">
              {t('roomCard.waitingHint')}
            </AppText>
          ) : null}
        </View>
      </Pressable>
      <IconButton
        icon="cog-outline"
        accessibilityLabel={t('roomSettings.title')}
        onPress={() => go(`/spaces/${room.id}/date-lock`)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.snug,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.snug },
  main: { flex: 1, minHeight: 64 },
  pressed: { opacity: 0.85 },
  badge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: Spacing.one },
  actions: { flexDirection: 'row', gap: Spacing.two },
  action: { flex: 1 },
});
