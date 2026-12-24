import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  Card,
  Dialog,
  EmptyState,
  ScreenHeader,
  SegmentedControl,
  Skeleton,
} from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { deleteScheduled, setScheduledPaused, type Scheduled } from '@/features/room/scheduled/api';
import { DeliveredList } from '@/features/room/scheduled/components/delivered-list';
import { countLabel, describeMoment, describeRepeat } from '@/features/room/scheduled/logic';
import { useScheduled } from '@/features/room/scheduled/use-scheduled';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

/**
 * MS7: scheduled messages. Pending is mine alone; Sent and Received are those that have arrived,
 * so a partner's waiting message stays a surprise.
 */
export default function ScheduledMessagesScreen() {
  // `tab` comes with the push of an arrived message, which opens Received.
  const params = useLocalSearchParams<{ id: string; tab?: string }>();
  const { id } = params;
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { partnerName } = useCoupleRoom(id);
  const { list, loading, error, reload } = useScheduled(id);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [tab, setTab] = useState<'pending' | 'sent' | 'received'>(
    params.tab === 'received' ? 'received' : 'pending',
  );

  async function run(rowId: string, action: () => Promise<{ error: string | null }>) {
    setBusy(rowId);
    setFailed(null);
    const result = await action();
    setBusy(null);
    setFailed(result.error);
    reload();
  }

  const write = () => router.push(`/spaces/${id}/room-schedule` as Href);
  const edit = (row: Scheduled) =>
    router.push({ pathname: `/spaces/${id}/room-schedule`, params: { edit: row.id } } as Href);

  const status = (row: Scheduled) => {
    if (row.status === 'active')
      return t('later.next', { moment: describeMoment(new Date(row.next_at)) });
    if (row.pause_reason === 'partner_left') return t('later.pausedPartnerLeft');
    return t(row.pause_reason === 'failed' ? 'later.pausedFailed' : 'later.paused');
  };

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
        ]}
      >
        <ScreenHeader title={t('later.title')} onBack={() => router.back()} />
        <SegmentedControl
          options={[
            { value: 'pending', label: t('later.tab.pending') },
            { value: 'sent', label: t('later.tab.sent') },
            { value: 'received', label: t('later.tab.received') },
          ]}
          value={tab}
          onChange={setTab}
        />
        {tab === 'pending' ? (
          <AppText color="textSecondary">{t('later.intro', { name: partnerName })}</AppText>
        ) : null}
        {failed ? <Banner tone="error" message={failed} /> : null}

        {tab !== 'pending' ? (
          <DeliveredList spaceId={id} tab={tab} partnerName={partnerName} />
        ) : loading ? (
          <>
            <Skeleton height={96} radius={Radius.lg} />
            <Skeleton height={96} radius={Radius.lg} />
          </>
        ) : !list ? (
          <EmptyState
            icon="cloud-off-outline"
            title={t('room.loadFailed')}
            message={error ?? undefined}
            actionLabel={t('common.retry')}
            onAction={reload}
          />
        ) : list.length === 0 ? (
          <EmptyState
            icon="email-heart-outline"
            title={t('later.emptyTitle')}
            message={t('later.emptyMessage')}
            actionLabel={t('later.new')}
            onAction={write}
          />
        ) : (
          <>
            <Button title={t('later.new')} icon="clock-plus-outline" fullWidth onPress={write} />
            <AppText variant="caption" color="textSecondary">
              {countLabel(list.length)}
            </AppText>
            {list.map((row) => (
              <Card key={row.id}>
                <View style={styles.card}>
                  <AppText numberOfLines={3}>{row.body}</AppText>
                  <AppText variant="label" color="coupleText">
                    {status(row)}
                  </AppText>
                  <AppText variant="caption" color="textSecondary">
                    {describeRepeat(row.repeat, row.weekdays, row.until_date)}
                  </AppText>
                  <View style={styles.actions}>
                    <Button title={t('common.edit')} variant="ghost" onPress={() => edit(row)} />
                    <Button
                      title={t(row.status === 'active' ? 'later.pause' : 'later.resume')}
                      variant="ghost"
                      loading={busy === row.id}
                      onPress={() =>
                        void run(row.id, () => setScheduledPaused(row.id, row.status === 'active'))
                      }
                    />
                    <Button
                      title={t('common.delete')}
                      variant="ghost"
                      onPress={() => setCancelling(row.id)}
                    />
                  </View>
                </View>
              </Card>
            ))}
          </>
        )}
      </ScrollView>
      <Dialog
        visible={cancelling !== null}
        title={t('later.cancelTitle')}
        message={t('later.cancelMessage')}
        onDismiss={() => setCancelling(null)}
        actions={[
          {
            label: t('later.cancelConfirm'),
            variant: 'danger',
            onPress: () => {
              const rowId = cancelling;
              setCancelling(null);
              if (rowId) void run(rowId, () => deleteScheduled(rowId));
            },
          },
          { label: t('later.keep'), variant: 'ghost', onPress: () => setCancelling(null) },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    gap: Spacing.three,
  },
  card: { gap: Spacing.one },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.one },
});
