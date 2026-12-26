import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, EmptyState, OfflineBanner, ScreenHeader } from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { useLocalDay, useSpecialDates } from '../use-dates';
import { DateList } from './date-list';

/** CP2: every special date of the Room. Either partner adds, changes and deletes. */
export function DatesScreen({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const today = useLocalDay();
  const { partnerId, alone } = useCoupleRoom(spaceId);
  const { data, error, refetch } = useSpecialDates(spaceId);

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  const edit = (dateId?: string) =>
    router.push(`/spaces/${spaceId}/room-date${dateId ? `?dateId=${dateId}` : ''}` as Href);

  return (
    <View style={[styles.screen, { backgroundColor: theme.background, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <ScreenHeader title={t('dates.title')} onBack={() => router.back()} />
      </View>
      <ScrollView contentContainerStyle={styles.list}>
        <OfflineBanner />
        {alone ? <AppText color="textSecondary">{t('dates.needPartner')}</AppText> : null}
        {!data ? (
          error ? (
            <EmptyState
              icon="cloud-off-outline"
              title={t('dates.loadFailed')}
              actionLabel={t('common.retry')}
              onAction={() => void refetch()}
            />
          ) : (
            <ActivityIndicator color={theme.primary} />
          )
        ) : data.length === 0 ? (
          <EmptyState
            icon="calendar-heart"
            title={t('dates.emptyTitle')}
            message={t('dates.emptyMessage')}
          />
        ) : (
          <DateList dates={data} today={today} onEdit={edit} />
        )}
      </ScrollView>
      {partnerId ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.three }]}>
          <Button
            title={t('ourDates.new')}
            icon="plus"
            size="lg"
            fullWidth
            onPress={() => edit()}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  list: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.snug,
  },
  footer: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two },
});
