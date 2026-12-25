import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText, Banner, Button, ProgressRing } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';

import { errorMessageKey } from '../messages';
import type { BackupRun } from '../run';

/** What the backup or restore is doing now: waiting, running with progress, done or failed. */
export function BackupRunStatus({ run, onCancel }: { run: BackupRun; onCancel: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();

  if (run.state === 'idle') return null;
  if (run.state === 'waiting') {
    return <Banner tone="info" message={t(`backup.waiting.${run.on}`)} />;
  }
  if (run.state === 'done') {
    const lines = [t(run.job === 'backup' ? 'backup.run.done' : 'backup.restore.done')];
    if (!run.chats) lines.push(t('backup.restore.noChats'));
    if (run.missing > 0) lines.push(t('backup.run.missing', { count: run.missing }));
    return <Banner tone="success" message={lines.join(' ')} />;
  }
  if (run.state === 'failed') {
    const reason = t(errorMessageKey(run.code));
    return (
      <Banner
        tone="error"
        message={t(run.job === 'backup' ? 'backup.run.failed' : 'backup.restore.failed', {
          reason,
        })}
      />
    );
  }

  const { step } = run;
  const progress = step.step === 'files' && step.total > 0 ? step.done / step.total : null;
  const label =
    step.step === 'files'
      ? t(run.job === 'backup' ? 'backup.run.files' : 'backup.restore.files', {
          done: step.done + 1,
          total: step.total,
        })
      : t(step.step === 'finishing' ? 'backup.run.finishing' : 'backup.run.preparing');

  return (
    <>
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
      <Button
        title={t('common.cancel')}
        variant="ghost"
        disabled={run.cancelling}
        onPress={onCancel}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.snug },
  text: { flex: 1 },
});
