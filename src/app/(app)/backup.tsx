import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  Dialog,
  FormSection,
  ScreenHeader,
  SegmentedControl,
  Skeleton,
  SwitchRow,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { BackupRunStatus } from '@/features/backup/components/backup-run-status';
import { sizeParts } from '@/features/backup/logic';
import { FREQUENCIES } from '@/features/backup/settings';
import { useBackup } from '@/features/backup/use-backup';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';
import { formatClockTime } from '@/lib/date';

/** PB7: the app-wide backup to my own Google Drive. */
export default function BackupScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { t, language } = useTranslation();
  const backup = useBackup();
  const { connection, settings, summary } = backup;
  const [confirmOpen, setConfirmOpen] = useState(false);
  const connected = connection?.state === 'connected';

  function lastDate(iso: string) {
    const day = new Date(iso).toLocaleDateString(language === 'ar' ? 'ar-EG' : 'en-US', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return `${day} ${formatClockTime(iso)}`;
  }

  function size(bytes: number) {
    const { value, unit } = sizeParts(bytes);
    return t(`backup.size.${unit}`, { n: value });
  }

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader title={t('backup.title')} onBack={() => router.back()} />

        <Banner tone="info" message={t('backup.notReady')} />

        {backup.error ? (
          <>
            <Banner tone="error" message={backup.error} />
            <Button
              title={t('common.retry')}
              icon="refresh"
              variant="secondary"
              onPress={backup.reload}
            />
          </>
        ) : null}
        {backup.notice ? <Banner tone="info" message={backup.notice} /> : null}

        {backup.loading ? <Skeleton height={160} radius={12} /> : null}

        {connection ? (
          <FormSection title={t('backup.account.title')} description={t('backup.account.hint')}>
            {connection.state !== 'none' ? (
              <AppText variant="bodyStrong">{connection.email}</AppText>
            ) : null}
            {connection.state === 'reconnect' ? (
              <Banner tone="error" message={t('backup.reconnectNeeded')} />
            ) : null}
            {!connected ? (
              <Button
                title={t(connection.state === 'none' ? 'backup.connect' : 'backup.reconnect')}
                icon="google-drive"
                loading={backup.busy}
                onPress={backup.connect}
              />
            ) : null}
            {connection.state !== 'none' ? (
              <Button
                title={t('backup.disconnect')}
                variant="ghost"
                disabled={backup.busy || backup.running}
                onPress={() => setConfirmOpen(true)}
              />
            ) : null}
          </FormSection>
        ) : null}

        {connected ? (
          <>
            <FormSection title={t('backup.status.title')}>
              {backup.listError ? (
                <>
                  <Banner tone="error" message={backup.listError} />
                  <Button
                    title={t('common.retry')}
                    icon="refresh"
                    variant="secondary"
                    onPress={backup.reload}
                  />
                </>
              ) : summary ? (
                <>
                  <AppText>{t('backup.status.last', { date: lastDate(summary.lastAt) })}</AppText>
                  <AppText>{t('backup.status.size', { size: size(summary.bytes) })}</AppText>
                </>
              ) : (
                <AppText color="textSecondary">{t('backup.status.none')}</AppText>
              )}
              <BackupRunStatus run={backup.run} />
              {/* Disabled until there is something real to back up. */}
              <Button
                title={t('backup.now')}
                icon="cloud-upload-outline"
                disabled
                onPress={() => {}}
              />
              <AppText variant="caption" color="textSecondary">
                {t('backup.nowHint')}
              </AppText>
            </FormSection>

            <FormSection title={t('backup.options.title')} description={t('backup.options.hint')}>
              <SwitchRow
                title={t('backup.wifiOnly')}
                subtitle={t('backup.wifiOnlyHint')}
                value={settings.wifiOnly}
                onValueChange={(wifiOnly) => void backup.change({ wifiOnly })}
              />
              <AppText variant="bodyStrong">{t('backup.frequency')}</AppText>
              <SegmentedControl
                accessibilityLabel={t('backup.frequency')}
                options={FREQUENCIES.map((value) => ({
                  value,
                  label: t(`backup.frequency.${value}`),
                }))}
                value={settings.frequency}
                onChange={(frequency) => void backup.change({ frequency })}
              />
            </FormSection>
          </>
        ) : null}

        <Dialog
          visible={confirmOpen}
          title={t('backup.disconnectTitle')}
          message={t('backup.disconnectMessage')}
          onDismiss={() => setConfirmOpen(false)}
          actions={[
            {
              label: t('backup.disconnect'),
              variant: 'danger',
              onPress: () => {
                setConfirmOpen(false);
                void backup.disconnect();
              },
            },
            {
              label: t('backup.disconnectKeep'),
              variant: 'secondary',
              onPress: () => setConfirmOpen(false),
            },
          ]}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.five },
});
