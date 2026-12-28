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
  SegmentedControl,
  Skeleton,
  SwitchRow,
  type DialogAction,
  WarmScreen,
  WarmTitle,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { BackupRunStatus } from '@/features/backup/components/backup-run-status';
import { PasswordForm } from '@/features/backup/components/password-form';
import { sizeParts } from '@/features/backup/logic';
import { errorMessageKey } from '@/features/backup/messages';
import { FREQUENCIES } from '@/features/backup/settings';
import { useBackup } from '@/features/backup/use-backup';
import { useTranslation } from '@/i18n/use-translation';
import { formatClockTime } from '@/lib/date';

type Ask = 'disconnect' | 'delete' | 'mobile' | 'replace';

/** PB7 and PB8: the app-wide backup to my own Google Drive, and bringing it back. */
export default function BackupScreen() {
  const router = useRouter();
  const { t, language } = useTranslation();
  const backup = useBackup();
  const { connection, settings, info, run, running } = backup;
  const [ask, setAsk] = useState<Ask | null>(null);
  const [changing, setChanging] = useState(false);
  const connected = connection?.state === 'connected';
  const found = info?.found ?? null;
  const hasKey = info?.hasKey ?? false;
  const locked = backup.busy || running;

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

  async function backUpNow() {
    if (await backup.onMobileData()) setAsk('mobile');
    else backup.backUp();
  }

  const answer = (label: string, work: () => void, variant?: DialogAction['variant']) => ({
    label,
    variant,
    onPress: () => {
      setAsk(null);
      work();
    },
  });
  const cancel = answer(t('common.cancel'), () => {}, 'ghost');

  const dialogs: Record<Ask, { title: string; message: string; actions: DialogAction[] }> = {
    disconnect: {
      title: t('backup.disconnectTitle'),
      message: t('backup.disconnectMessage'),
      actions: [
        answer(t('backup.disconnectKeep'), () => void backup.disconnect(false)),
        answer(t('backup.disconnectDelete'), () => void backup.disconnect(true), 'danger'),
        cancel,
      ],
    },
    delete: {
      title: t('backup.delete.title'),
      message: t('backup.delete.message'),
      actions: [answer(t('backup.delete'), () => void backup.erase(), 'danger'), cancel],
    },
    mobile: {
      title: t('backup.mobile.title'),
      message: t('backup.mobile.message'),
      actions: [answer(t('backup.mobile.go'), () => backup.backUp()), cancel],
    },
    replace: {
      title: t('backup.replace.title'),
      message: t('backup.replace.message'),
      actions: [answer(t('backup.replace.go'), () => backup.backUp(true), 'danger'), cancel],
    },
  };
  const dialog = ask ? dialogs[ask] : null;
  const shrunk = run.state === 'failed' && run.code === 'shrunk';

  return (
    <WarmScreen>
      <SafeAreaView style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <WarmTitle title={t('backup.title')} onBack={() => router.back()} />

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
              <Button
                title={t(
                  connection.state === 'none'
                    ? 'backup.connect'
                    : connected
                      ? 'backup.changeAccount'
                      : 'backup.reconnect',
                )}
                icon="google-drive"
                variant={connected ? 'secondary' : 'primary'}
                loading={backup.busy}
                disabled={running}
                onPress={backup.connect}
              />
              {connection.state !== 'none' ? (
                <Button
                  title={t('backup.disconnect')}
                  variant="ghost"
                  disabled={locked}
                  onPress={() => setAsk('disconnect')}
                />
              ) : null}
            </FormSection>
          ) : null}

          {info?.error ? (
            <>
              <Banner tone="error" message={t(errorMessageKey(info.error))} />
              <Button
                title={t('common.retry')}
                icon="refresh"
                variant="secondary"
                onPress={backup.reload}
              />
            </>
          ) : null}

          {connected && info && !info.error ? (
            <>
              <FormSection title={t('backup.status.title')}>
                {found ? (
                  <>
                    <AppText>
                      {t('backup.status.last', { date: lastDate(found.createdAt) })}
                    </AppText>
                    <AppText>{t('backup.status.size', { size: size(found.bytes) })}</AppText>
                    {hasKey && backup.overdue ? (
                      <Banner tone="info" message={t('backup.status.overdue')} />
                    ) : null}
                  </>
                ) : (
                  <AppText color="textSecondary">{t('backup.status.none')}</AppText>
                )}
                <BackupRunStatus run={run} onCancel={backup.cancel} />
                {shrunk ? (
                  <Button
                    title={t('backup.replace.go')}
                    variant="ghost"
                    onPress={() => setAsk('replace')}
                  />
                ) : null}
                {hasKey && !running ? (
                  <Button
                    title={t('backup.now')}
                    icon="cloud-upload-outline"
                    disabled={backup.busy}
                    onPress={() => void backUpNow()}
                  />
                ) : null}
              </FormSection>

              {found ? (
                <FormSection
                  title={t('backup.restore.title')}
                  description={t('backup.restore.hint')}
                >
                  {running ? null : (
                    <PasswordForm
                      confirm={false}
                      action={t('backup.restore.action')}
                      variant={hasKey ? 'secondary' : 'primary'}
                      busy={backup.busy}
                      onSubmit={backup.restore}
                    />
                  )}
                </FormSection>
              ) : null}

              {!hasKey && !found ? (
                <FormSection
                  title={t('backup.password.title')}
                  description={t('backup.password.hint')}
                >
                  <PasswordForm
                    confirm
                    action={t('backup.password.set')}
                    busy={backup.busy}
                    onSubmit={(password) => void backup.setPassword(password)}
                  />
                </FormSection>
              ) : null}

              {hasKey ? (
                <>
                  <FormSection
                    title={t('backup.options.title')}
                    description={t('backup.options.hint')}
                  >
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
                    <SwitchRow
                      title={t('backup.wifiOnly')}
                      subtitle={t('backup.wifiOnlyHint')}
                      value={settings.wifiOnly}
                      onValueChange={(wifiOnly) => void backup.change({ wifiOnly })}
                    />
                  </FormSection>

                  <FormSection
                    title={t('backup.password.title')}
                    description={t('backup.password.hint')}
                  >
                    {changing ? (
                      <PasswordForm
                        confirm
                        action={t('backup.password.set')}
                        busy={backup.busy}
                        onSubmit={(password) => {
                          setChanging(false);
                          void backup.changePassword(password);
                        }}
                      />
                    ) : (
                      <Button
                        title={t('backup.password.change')}
                        variant="secondary"
                        disabled={locked}
                        onPress={() => setChanging(true)}
                      />
                    )}
                  </FormSection>
                </>
              ) : null}

              {found ? (
                <Button
                  title={t('backup.delete')}
                  variant="ghost"
                  disabled={locked}
                  onPress={() => setAsk('delete')}
                />
              ) : null}
            </>
          ) : null}

          <Dialog
            visible={!!dialog}
            title={dialog?.title ?? ''}
            message={dialog?.message}
            onDismiss={() => setAsk(null)}
            actions={dialog?.actions ?? []}
          />
        </ScrollView>
      </SafeAreaView>
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.five },
});
