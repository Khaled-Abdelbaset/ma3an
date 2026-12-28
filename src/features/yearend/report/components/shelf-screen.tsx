/** MA3-322: the keepsake shelf, one envelope per year lived together. */
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Entrance, GlowIcon, WarmCard, WarmScreen, WarmTitle } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import type { ShelfYear } from '../types';

export function ShelfScreen({
  years,
  onOpen,
}: {
  years: ShelfYear[];
  onOpen: (year: number) => void;
}) {
  const { t, formatNumber } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <WarmScreen style={{ paddingTop: insets.top }}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.five }]}
      >
        <WarmTitle
          title={t('yearReport.shelf')}
          subtitle={t('yearReport.shelfSub')}
          onBack={router.back}
        />
        {years.length === 0 ? (
          <AppText color="textSecondary" style={styles.center}>
            {t('yearReport.shelfEmpty')}
          </AppText>
        ) : null}
        {years.map(({ year, open, cover }, i) => {
          const title = t('yearReport.yearCard', {
            year: formatNumber(year).replace(/[,٬]/g, ''),
          });
          const detail = t(open ? 'yearReport.open' : 'yearReport.locked');
          return (
            <Entrance key={year} index={i}>
              <WarmCard
                onPress={open ? () => onOpen(year) : undefined}
                accessibilityLabel={`${title}، ${detail}`}
                style={styles.card}
              >
                {cover && open ? (
                  <Image source={cover} style={styles.cover} contentFit="cover" />
                ) : (
                  <GlowIcon icon={open ? 'email-heart-outline' : 'lock-outline'} />
                )}
                <View style={styles.text}>
                  <AppText variant="heading">{title}</AppText>
                  <AppText variant="caption" color="textSecondary">
                    {detail}
                  </AppText>
                </View>
              </WarmCard>
            </Entrance>
          );
        })}
      </ScrollView>
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.three, gap: Spacing.snug },
  center: { textAlign: 'center' },
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  cover: { width: 56, height: 56, borderRadius: Radius.md },
  text: { flex: 1 },
});
