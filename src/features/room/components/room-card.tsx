import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Avatar, Button, Icon, IconButton } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { firstName, partnerOf } from '@/features/spaces/home-groups';
import type { SpaceSummary } from '@/features/spaces/types';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';
import { spaceAccent } from '@/lib/space-accent';

import { myRoom } from '../my-room';

/** MA3-322: the way into the Room, at the top of home: no partner, waiting, or paired. */
export function RoomCard({
  spaces,
  myId,
}: {
  spaces: readonly SpaceSummary[];
  myId: string | undefined;
}) {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const accent = spaceAccent('couple', theme);
  const room = myRoom(spaces);
  const go = (path: string) => router.push(path as Href);
  const surface = [styles.card, { backgroundColor: accent.soft, borderColor: accent.main }];

  const heart = (
    <View style={[styles.badge, { backgroundColor: theme.surface }]}>
      <Icon
        name={room.state === 'paired' ? 'heart' : 'heart-outline'}
        size={28}
        color="coupleText"
      />
    </View>
  );

  if (room.state === 'none') {
    return (
      <View style={surface}>
        <View style={styles.row}>
          {heart}
          <View style={styles.text}>
            <AppText variant="heading" accessibilityRole="header">
              {t('roomCard.title')}
            </AppText>
            <AppText variant="caption">{t('roomCard.noneHint')}</AppText>
          </View>
        </View>
        <View style={styles.actions}>
          <View style={styles.action}>
            <Button title={t('roomCard.invite')} onPress={() => go('/spaces/new?type=couple')} />
          </View>
          <View style={styles.action}>
            <Button
              title={t('roomCard.join')}
              variant="secondary"
              onPress={() => go('/spaces/join')}
            />
          </View>
        </View>
      </View>
    );
  }

  const { space } = room;
  const partner = partnerOf(space, myId);
  const partnerName = partner?.nickname || firstName(partner?.name ?? '') || t('common.member');
  const waiting = room.state === 'waiting';
  const title = waiting ? t('roomCard.title') : t('roomCard.paired', { name: partnerName });
  const hint = waiting ? t('roomCard.waiting') : t('roomCard.enter');
  const open = () => {
    if (!waiting) go(`/spaces/${space.id}/room`);
    else go(space.isOwner ? `/spaces/${space.id}/invite` : `/spaces/${space.id}`);
  };

  // One line: the way in, then the lock.
  return (
    <View style={[surface, styles.row]}>
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${hint}`}
        style={({ pressed }) => [styles.row, styles.main, pressed && styles.pressed]}
      >
        {waiting ? heart : <Avatar name={partnerName} uri={partner?.avatarUrl} size={52} />}
        <View style={styles.text}>
          <AppText variant="heading" numberOfLines={1}>
            {title}
          </AppText>
          <AppText variant="caption">{hint}</AppText>
          {waiting && space.isOwner ? (
            <AppText variant="caption" color="textSecondary">
              {t('roomCard.waitingHint')}
            </AppText>
          ) : null}
        </View>
      </Pressable>
      {waiting ? null : (
        <IconButton
          icon="lock-outline"
          accessibilityLabel={t('roomCard.lockA11y')}
          onPress={() => go(`/spaces/${space.id}/date-lock`)}
        />
      )}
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
