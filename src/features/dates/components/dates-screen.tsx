import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, EmptyState, Icon, OfflineBanner, ScreenHeader } from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { ICON_NAME, detail, headline } from '../format';
import { sortDates, type DateView } from '../logic';
import { useLocalDay, useSpecialDates } from '../use-dates';

function DateCard({ view, onPress }: { view: DateView; onPress: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('dates.editA11y', {
        title: view.date.title,
        detail: `${headline(view)}. ${detail(view)}`,
      })}
      onPress={onPress}
      style={[
        styles.card,
        {
          backgroundColor: view.isToday ? theme.coupleSoft : theme.surface,
          borderColor: view.isToday ? theme.couple : theme.border,
        },
      ]}
    >
      <View style={[styles.badge, { backgroundColor: theme.coupleSoft }]}>
        <Icon name={ICON_NAME[view.date.icon]} size={28} color="coupleText" />
      </View>
      <View style={styles.text}>
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
          {view.date.title}
        </AppText>
        <AppText variant="heading" color={view.passed ? 'textSecondary' : 'text'}>
          {headline(view)}
        </AppText>
        <AppText variant="caption" color="textSecondary">
          {detail(view)}
        </AppText>
      </View>
    </Pressable>
  );
}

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
  const views = sortDates(data ?? [], today);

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
        ) : views.length === 0 ? (
          <EmptyState
            icon="calendar-heart"
            title={t('dates.emptyTitle')}
            message={t('dates.emptyMessage')}
          />
        ) : (
          views.map((view) => (
            <DateCard key={view.date.id} view={view} onPress={() => edit(view.date.id)} />
          ))
        )}
      </ScrollView>
      {partnerId ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.three }]}>
          <Button title={t('dates.add')} icon="plus" size="lg" fullWidth onPress={() => edit()} />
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
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderWidth: 1,
    borderRadius: Radius.lg,
  },
  badge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: Spacing.one },
  footer: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two },
});
