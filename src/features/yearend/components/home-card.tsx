/**
 * The way in from home. Home is outside the Room's date lock, so it shows nothing anyone wrote:
 * only that the year-end is open and how long is left. Prominent for the two weeks and the first
 * week of January; a quiet row the rest of the year, once there is a past year to look at.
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
import { unwrap } from '@/lib/query/unwrap';

import { loadYearEnd } from '../api';
import { currentYear, phaseOf, showsEntry } from '../logic';
import { timeLeftText } from '../format';

export function YearHomeCard() {
  const router = useRouter();
  const { t } = useTranslation();
  const userId = useSession().session?.user.id ?? '';
  const today = useLocalDay();
  const { data: room } = useMyRoom();
  const spaceId = room?.partnerId ? room.id : '';
  const { data, dataUpdatedAt } = useQuery({
    queryKey: queryKeys.yearEnd(userId, spaceId),
    queryFn: async () => unwrap(await loadYearEnd(spaceId)),
    enabled: !!userId && !!spaceId,
    ...cacheOptions('room'),
    meta: PRIVATE_META,
  });
  if (!data || !spaceId) return null;
  const now = dataUpdatedAt + data.clockOffset;
  const window = currentYear(data.years, now);
  if (!window) return null;
  const phase = phaseOf(window, now);
  const quiet = !showsEntry(today);
  const line = quiet
    ? t('year.hub.shelf')
    : phase === 'adding'
      ? `${t('year.home.open')} · ${timeLeftText(Date.parse(window.revealAt), now)}`
      : t('year.home.ready');
  return (
    <Card
      accent="couple"
      onPress={() => router.push(`/spaces/${spaceId}/room-yearend` as Href)}
      accessibilityLabel={`${t('year.title')}. ${line}`}
    >
      <View style={styles.row}>
        <Icon name="party-popper" size={quiet ? 20 : 28} color="coupleText" />
        <View style={styles.text}>
          {quiet ? null : <AppText variant="bodyStrong">{t('year.title')}</AppText>}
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
