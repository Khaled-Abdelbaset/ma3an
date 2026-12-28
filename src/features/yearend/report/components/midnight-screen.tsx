/** MA3-322: midnight. A countdown, soft fireworks over our tree, one sealed wish from each. */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Entrance, IconButton, WarmCard, WarmScreen, WaxSeal } from '@/components/ui';
import { FontFamily, Spacing } from '@/constants/theme';
import { ENVELOPE_ART } from '@/features/secret/components/envelope-art';
import { useTranslation } from '@/i18n';
import { numberLineRow } from '@/lib/direction';
import { haptic } from '@/lib/motion';

import { countdownParts, secondsToMidnight } from '../midnight';
import { SIDES } from '../steps';
import type { YearReport } from '../types';
import { Fireworks } from './fireworks';
import { MemoryTree } from './memory-tree';
import { Ink, Paper } from './parts';

/** `previewSeconds` starts a short countdown instead of waiting for the real midnight. */
export function MidnightScreen({
  report,
  previewSeconds,
}: {
  report: YearReport;
  previewSeconds?: number;
}) {
  const { t, formatNumber, isRTL } = useTranslation();
  const insets = useSafeAreaInsets();
  const [end] = useState(() =>
    previewSeconds ? Date.now() + previewSeconds * 1000 : new Date(report.year + 1, 0, 1).getTime(),
  );
  const [now, setNow] = useState(() => Date.now());
  const [opened, setOpened] = useState<readonly string[]>([]);
  // The same maths for a preview: seconds left until `end`.
  const left = previewSeconds
    ? Math.max(0, Math.ceil((end - now) / 1000))
    : secondsToMidnight(report.year, new Date(now));
  const come = left === 0;

  useEffect(() => {
    if (come) {
      haptic.heavy();
      return;
    }
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [come]);

  const pad = (n: number, first: boolean) =>
    (first || n >= 10 ? '' : formatNumber(0)) + formatNumber(n);

  return (
    <WarmScreen style={{ paddingTop: insets.top }}>
      {come ? <Fireworks /> : null}
      <View style={styles.top}>
        <IconButton icon="close" accessibilityLabel={t('yearReport.close')} onPress={router.back} />
      </View>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.four }]}
      >
        <AppText variant="title" accessibilityRole="header" style={styles.center}>
          {t(come ? 'yearReport.midnight' : 'yearReport.midnightSoon')}
        </AppText>
        {come ? null : (
          <View style={[styles.clock, { flexDirection: numberLineRow(isRTL) }]}>
            <AppText style={styles.digits}>
              {countdownParts(left)
                .map((n, i) => pad(n, i === 0))
                .join(' : ')}
            </AppText>
          </View>
        )}
        <MemoryTree />
        {come
          ? SIDES.filter((side) => report[side].wish?.trim()).map((side, i) => {
              const title =
                side === 'me'
                  ? t('yearReport.myWish')
                  : t('yearReport.wishOf', { name: report[side].name });
              return (
                <Entrance key={side} index={i + 1} style={styles.stretch}>
                  {opened.includes(side) ? (
                    <Paper>
                      <Ink muted>{title}</Ink>
                      <Ink>{report[side].wish}</Ink>
                    </Paper>
                  ) : (
                    <WarmCard style={styles.sealed}>
                      <AppText variant="bodyStrong">{title}</AppText>
                      <WaxSeal
                        source={ENVELOPE_ART.seal}
                        label={t('yearReport.openWish', { title })}
                        onDone={() => setOpened((o) => [...o, side])}
                      />
                    </WarmCard>
                  )}
                </Entrance>
              );
            })
          : null}
      </ScrollView>
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', paddingHorizontal: Spacing.two },
  content: { alignItems: 'center', gap: Spacing.four, padding: Spacing.four },
  center: { textAlign: 'center' },
  clock: { justifyContent: 'center' },
  digits: { fontFamily: FontFamily.bold, fontSize: 48, lineHeight: 72 },
  stretch: { alignSelf: 'stretch' },
  sealed: { alignItems: 'center', gap: Spacing.snug },
});
