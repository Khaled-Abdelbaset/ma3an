import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText, Banner, ProgressRing } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';

import type { BackupRun } from '../run';

/** What the backup is doing now: preparing, uploading with a percentage, done or failed. */
export function BackupRunStatus({ run }: { run: BackupRun }) {
  const theme = useTheme();
  const { t } = useTranslation();

  if (run.state === 'idle') return null;
  if (run.state === 'done') return <Banner tone="success" message={t('backup.run.done')} />;
  if (run.state === 'failed') {
    return <Banner tone="error" message={t('backup.run.failed', { reason: run.error })} />;
  }
  const progress = run.state === 'uploading' && run.total > 0 ? run.sent / run.total : null;
  const label =
    progress === null
      ? t('backup.run.preparing')
      : t('backup.run.uploading', { percent: Math.floor(progress * 100) });

  return (
    <View style={styles.row} accessibilityLiveRegion="polite">
      {progress === null ? (
        <ActivityIndicator color={theme.primary} />
      ) : (
        <ProgressRing progress={progress} size={40} strokeWidth={4} accessibilityLabel={label} />
      )}
      <View style={styles.text}>
        <AppText variant="bodyStrong">{label}</AppText>
        <AppText variant="caption" color="textSecondary">
          {t('backup.run.keepOpen')}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.snug },
  text: { flex: 1 },
});
