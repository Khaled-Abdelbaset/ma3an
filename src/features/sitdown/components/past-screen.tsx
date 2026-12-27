/** The months we have sat, each a little piece of sky to step back into. */
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Banner, Button, ScreenHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation, type MessageKey } from '@/i18n';

import { YEAR } from '../logic';
import { usePastMonths } from '../use-past';
import { SKIES } from './sit-world';

export function SitPastScreen({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, formatNumber } = useTranslation();
  const months = usePastMonths(spaceId);
  const { refetch } = months;
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );
  const list = months.data ?? [];
  const open = (path: string) => router.push(`/spaces/${spaceId}/${path}` as Href);
  const name = (day: string) =>
    `${t(`moods.month.${Number(day.slice(5, 7))}` as MessageKey)} ${[...day.slice(0, 4)]
      .map((digit) => formatNumber(Number(digit)))
      .join('')}`;

  return (
    <ScrollView
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
      ]}
    >
      <ScreenHeader title={t('sit.past.title')} onBack={() => router.back()} />
      {months.error ? <Banner tone="error" message={months.error.message} /> : null}
      {months.isLoading ? <ActivityIndicator /> : null}
      {months.data && list.length === 0 ? (
        <AppText color="textSecondary" style={styles.center}>
          {t('sit.past.empty')}
        </AppText>
      ) : null}
      {list.length >= YEAR ? (
        <Button
          title={t('sit.year.title')}
          icon="movie-open-star-outline"
          size="lg"
          onPress={() => open('room-sitdown-year')}
        />
      ) : null}
      {list.map((month, index) => (
        <Pressable
          key={month.id}
          accessibilityRole="button"
          accessibilityLabel={name(month.plannedDay)}
          onPress={() => open(`room-sitdown-walk?cycleId=${month.id}`)}
        >
          <LinearGradient
            colors={SKIES[index % SKIES.length]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.month}
          >
            <AppText variant="heading" style={styles.monthName}>
              {name(month.plannedDay)}
            </AppText>
          </LinearGradient>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  center: { textAlign: 'center' },
  month: { height: 110, borderRadius: 22, justifyContent: 'flex-end', padding: Spacing.three },
  monthName: {
    color: '#FFF6EA',
    textShadowColor: 'rgba(20, 10, 40, 0.7)',
    textShadowRadius: 8,
  },
});
