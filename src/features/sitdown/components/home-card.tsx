/**
 * The small way in from home. Home is outside the Room's date lock, so it shows nothing anyone
 * wrote, not even the title: only that there is a sit-down and how many days are left.
 */
import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText, Card, Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { useLocalDay } from '@/features/dates/use-dates';
import { useMyRoom } from '@/features/room/use-my-room';
import { useTranslation } from '@/i18n';
import { queryKeys } from '@/lib/query/keys';
import { cacheOptions, PRIVATE_META } from '@/lib/query/policy';

import { loadOpenDay } from '../api';
import { daysBetween } from '../logic';

export function SitHomeCard() {
  const router = useRouter();
  const { t } = useTranslation();
  const userId = useSession().session?.user.id ?? '';
  const today = useLocalDay();
  const { data: room } = useMyRoom();
  const spaceId = room?.partnerId ? room.id : '';
  const { data: open } = useQuery({
    queryKey: queryKeys.sitHome(userId, spaceId),
    queryFn: () => loadOpenDay(spaceId),
    enabled: !!userId && !!spaceId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
  });
  if (!open || !spaceId) return null;
  const left = daysBetween(today, open.plannedDay);
  const line = open.started
    ? t('sit.main.running')
    : left > 0
      ? t('sit.main.left', { count: left })
      : left === 0
        ? t('sit.main.today')
        : t('sit.main.waiting');
  return (
    <Card
      accent="couple"
      onPress={() => router.push(`/spaces/${spaceId}/room-sitdown` as Href)}
      accessibilityLabel={`${t('sit.title')}. ${line}`}
    >
      <View style={styles.row}>
        <Icon name="flower-tulip-outline" size={28} color="coupleText" />
        <View style={styles.text}>
          <AppText variant="bodyStrong">{t('sit.title')}</AppText>
          <AppText variant="caption" color="textSecondary">
            {line}
          </AppText>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  text: { flex: 1 },
});
