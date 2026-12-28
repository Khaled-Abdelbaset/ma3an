/** Until the year is read and its files are opened, the report screens have nothing to show. */
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText, Banner, Button, Candle, WarmScreen, useWarm } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

export function ReportGate({
  report,
  children,
}: {
  report: { ready: boolean; error: string | null; reload: () => void };
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const warm = useWarm();
  // Once shown it stays: a later read must not start the report over.
  const [shown, setShown] = useState(report.ready);
  if (report.ready && !shown) setShown(true);
  if (shown) return children;
  return (
    <WarmScreen>
      <View style={styles.middle}>
        <Candle />
        {report.error ? (
          <>
            <Banner tone="error" message={report.error} />
            <Button title={t('common.retry')} variant="secondary" onPress={report.reload} />
            <Button title={t('common.back')} variant="ghost" onPress={router.back} />
          </>
        ) : (
          <>
            <ActivityIndicator color={warm.accent} />
            <AppText color="textSecondary">{t('year.add.working')}</AppText>
          </>
        )}
      </View>
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.four },
});
