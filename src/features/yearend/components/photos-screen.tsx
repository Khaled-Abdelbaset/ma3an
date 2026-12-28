/**
 * A photo for every month, and a top three: crowns on the months, or three photos of its own
 * (which need no monthly ones).
 */
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Banner, OptionRow, WarmScreen, WarmTitle } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

import { monthName } from '../format';
import { CROWNS, mineOf, topMode } from '../logic';
import { useYearEnd } from '../use-yearend';

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

export function YearPhotosScreen({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const year = useYearEnd(spaceId);
  const mine = year.window ? mineOf(year.items, year.window.year) : [];
  const photos = mine.filter((item) => item.kind === 'photo');
  const [picked, setPicked] = useState<'own' | 'crown'>('crown');
  const saved = topMode(mine);
  // Separate photos decide while they are there; otherwise the choice is mine to change.
  const mode = saved === 'own' ? 'own' : picked;
  const add = (query: string) =>
    router.push(`/spaces/${spaceId}/room-yearend-add?${query}` as Href);

  return (
    <WarmScreen>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
        ]}
      >
        <WarmTitle
          title={t('year.photos.title')}
          subtitle={t('year.photos.hint')}
          onBack={() => router.back()}
        />
        {year.error ? <Banner tone="error" message={year.error} /> : null}
        <AppText variant="bodyStrong" accessibilityRole="header">
          {t('year.photos.top')}
        </AppText>
        <OptionRow
          icon="crown-outline"
          title={t('year.photos.byCrown')}
          detail={t(saved === 'own' ? 'year.photos.switchHint' : 'year.photos.byCrownHint')}
          selected={mode === 'crown'}
          onPress={() => setPicked('crown')}
        />
        <OptionRow
          icon="image-multiple-outline"
          title={t('year.photos.byOwn')}
          detail={t('year.photos.byOwnHint')}
          selected={mode === 'own'}
          onPress={() => setPicked('own')}
        />
        {mode === 'own'
          ? CROWNS.map((place) => {
              const top = mine.find((item) => item.kind === 'top' && item.slot === place);
              return (
                <OptionRow
                  key={place}
                  icon={top ? 'crown' : 'image-plus'}
                  title={t(top ? 'year.photos.topFilled' : 'year.photos.topEmpty', {
                    place: formatNumber(place),
                  })}
                  detail={top?.value?.text}
                  onPress={() => add(`kind=top&slot=${place}`)}
                />
              );
            })
          : null}
        <AppText variant="bodyStrong" accessibilityRole="header">
          {t('year.photos.months')}
        </AppText>
        {MONTHS.map((month) => {
          const photo = photos.find((item) => item.slot === month);
          const name = monthName(month);
          return (
            <OptionRow
              key={month}
              icon={photo?.crown ? 'crown' : photo ? 'image-check-outline' : 'image-plus'}
              title={t(photo ? 'year.photos.filled' : 'year.photos.empty', { month: name })}
              detail={
                photo?.crown
                  ? t('year.add.crownPlace', { place: formatNumber(photo.crown) })
                  : photo?.value?.text
              }
              onPress={() => add(`kind=photo&slot=${month}`)}
            />
          );
        })}
      </ScrollView>
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
});
