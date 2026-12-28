import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  Dialog,
  Icon,
  ProgressRing,
  type IconName,
  Entrance,
  WarmCard,
  WarmScreen,
  WarmTitle,
} from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/query/keys';
import { PRIVATE_META } from '@/lib/query/policy';

import { roomStore } from '../../local';
import { dropOldVoiceNotes } from '../../local/sync';
import { cleanOldVoiceNotes } from '../api';
import { megabytes, storageLevel } from '../logic';
import { useStorageUsage } from '../use-storage-usage';

function Line({ icon, label, bytes }: { icon: IconName; label: string; bytes: number }) {
  const { t } = useTranslation();
  const size = t('media.storage.mb', { size: formatNumber(megabytes(bytes)) });
  return (
    <View style={styles.line} accessible accessibilityLabel={`${label}: ${size}`}>
      <Icon name={icon} size={22} color="textSecondary" />
      <AppText style={styles.flex}>{label}</AppText>
      <AppText color="textSecondary">{size}</AppText>
    </View>
  );
}

/** X8: what our Room keeps, how full it is, and one tap to clear old voice notes. */
export function StorageScreen({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const client = useQueryClient();
  const userId = useSession().session?.user.id ?? '';
  const usage = useStorageUsage(spaceId);
  // What the files kept on this phone take. Asked each time the screen opens.
  const onPhone = useQuery({
    queryKey: [...queryKeys.roomStorage(userId, spaceId), 'phone'],
    queryFn: () => roomStore.fileBytes({ userId, spaceId }),
    enabled: !!userId,
    staleTime: 0,
    meta: PRIVATE_META,
  });
  const data = usage.data;
  const level = storageLevel(data?.percent ?? 0);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  async function clean() {
    setAsking(false);
    setBusy(true);
    const cleaned = await cleanOldVoiceNotes(spaceId);
    setBusy(false);
    if (cleaned.error !== null) return setResult({ tone: 'error', text: cleaned.error });
    setResult({ tone: 'success', text: t('media.storage.cleaned', { count: cleaned.data! }) });
    // From this phone too. My partner's phone keeps what it has already saved.
    await dropOldVoiceNotes({ userId, spaceId });
    void client.invalidateQueries({ queryKey: queryKeys.roomStorage(userId, spaceId) });
    void client.invalidateQueries({ queryKey: ['room', userId, 'media'] });
  }

  return (
    <WarmScreen>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
        ]}
      >
        <WarmTitle title={t('media.storage.title')} onBack={() => router.back()} />
        {usage.error ? <Banner tone="error" message={usage.error.message} /> : null}
        {!data ? (
          usage.isPending ? (
            <ActivityIndicator color={theme.primary} accessibilityLabel={t('polish.loading')} />
          ) : (
            <Button title={t('common.retry')} onPress={() => void usage.refetch()} />
          )
        ) : (
          <>
            <Entrance style={styles.ring}>
              <ProgressRing
                progress={Math.min(1, data.percent / 100)}
                size={160}
                color={level === 'ok' ? theme.couple : theme.error}
                accessibilityLabel={t('media.storage.used', {
                  percent: formatNumber(Math.min(data.percent, 100)),
                })}
              />
              <AppText style={styles.center}>
                {t('media.storage.used', { percent: formatNumber(Math.min(data.percent, 100)) })}
              </AppText>
            </Entrance>
            {level !== 'ok' ? (
              <Banner
                tone={level === 'full' ? 'error' : 'warning'}
                message={t(level === 'full' ? 'media.storage.full' : 'media.storage.warn', {
                  percent: formatNumber(Math.min(data.percent, 100)),
                })}
              />
            ) : null}
            <WarmCard style={styles.lines}>
              <Line
                icon="image-outline"
                label={t('media.storage.photos')}
                bytes={data.photo_bytes}
              />
              <Line
                icon="microphone-outline"
                label={t('media.storage.voice')}
                bytes={data.voice_bytes}
              />
              <Line
                icon="sticker-emoji"
                label={t('media.storage.stickers')}
                bytes={data.sticker_bytes}
              />
              <Line
                icon="music-note-outline"
                label={t('media.storage.sounds')}
                bytes={data.sound_bytes}
              />
            </WarmCard>
            {onPhone.data ? (
              <Line icon="cellphone" label={t('media.storage.phone')} bytes={onPhone.data} />
            ) : null}
            <AppText variant="caption" color="textSecondary">
              {t('media.storage.budget', {
                size: formatNumber(megabytes(data.budget_bytes)),
              })}
            </AppText>
            {result ? <Banner tone={result.tone} message={result.text} /> : null}
            {data.old_voice_bytes > 0 ? (
              <Button
                title={t('media.storage.clean')}
                icon="broom"
                variant="secondary"
                loading={busy}
                onPress={() => setAsking(true)}
              />
            ) : null}
          </>
        )}
        <Dialog
          visible={asking}
          title={t('media.storage.clean')}
          message={t('media.storage.cleanHint')}
          actions={[
            { label: t('media.storage.cleanConfirm'), variant: 'danger', onPress: clean },
            { label: t('common.cancel'), variant: 'ghost', onPress: () => setAsking(false) },
          ]}
          onDismiss={() => setAsking(false)}
        />
      </ScrollView>
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  ring: { alignItems: 'center', gap: Spacing.two },
  center: { textAlign: 'center' },
  lines: { gap: Spacing.three },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
});
