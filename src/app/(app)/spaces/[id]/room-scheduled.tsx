import { useLocalSearchParams, useNavigation, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Dialog,
  EmptyState,
  Icon,
  ScreenHeader,
  SegmentedControl,
  Skeleton,
} from '@/components/ui';
import { MaxContentWidth, Radius, Sizes, Spacing, elevation } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { deleteScheduled, setScheduledPaused, type Scheduled } from '@/features/room/scheduled/api';
import {
  DeliveredList,
  useArrivalLetter,
} from '@/features/room/scheduled/components/delivered-list';
import { CardAction, LetterCard } from '@/features/room/scheduled/components/letter-card';
import { LetterPopup, type Letter } from '@/features/room/scheduled/components/letter-popup';
import {
  countLabel,
  describeMoment,
  describeRepeat,
  pickArrival,
} from '@/features/room/scheduled/logic';
import { useDelivered } from '@/features/room/scheduled/use-delivered';
import { useScheduled } from '@/features/room/scheduled/use-scheduled';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

/**
 * MS7: scheduled messages. Pending is mine alone; Sent and Received are those that have arrived,
 * so a partner's waiting message stays a surprise.
 */
export default function ScheduledMessagesScreen() {
  // `tab` and `open` come with the push of an arrived message (and the dot on the Room home):
  // Received, with that one opened. Both are cleared once it is closed.
  const params = useLocalSearchParams<{ id: string; tab?: string; open?: string }>();
  const { id, open } = params;
  const navigation = useNavigation();
  const router = useRouter();
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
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
  const delivered = useDelivered(id);
  const toLetter = useArrivalLetter(delivered.userId, partnerName);
  const [tapped, setTapped] = useState<Letter | null>(null);
  // The `open` whose message has been read from the server again: a copy from before the push
  // would show the one before.
  const [readFor, setReadFor] = useState<string | null>(null);

  // A push can reach this screen while it is already on the stack.
  const [asked, setAsked] = useState(open);
  if (open !== asked) {
    setAsked(open);
    setReadFor(null);
    if (open) {
      setTab('received');
      setTapped(null);
    }
  }

  const { refresh } = delivered;
  useEffect(() => {
    if (!open) return;
    let active = true;
    void refresh().then(() => active && setReadFor(open));
    return () => {
      active = false;
    };
  }, [open, refresh]);

  const pushed =
    open && readFor === open && delivered.list
      ? pickArrival(delivered.list, delivered.userId, open)
      : null;
  const letter = tapped ?? (pushed ? toLetter(pushed) : null);
  const closeLetter = useCallback(() => {
    setTapped(null);
    navigation.setParams({ tab: undefined, open: undefined } as never);
  }, [navigation]);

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

  // Writing belongs with what still waits: not with what was sent or has arrived.
  const canWrite = tab === 'pending' && !!list;

  const when = (row: Scheduled) => {
    if (row.status === 'active')
      return t('later.next', { moment: describeMoment(new Date(row.next_at)) });
    if (row.pause_reason === 'partner_left') return t('later.pausedPartnerLeft');
    // A plain pause is already said by the card's own status.
    return row.pause_reason === 'failed' ? t('later.pausedFailed') : null;
  };

  const scheduledLetter = (row: Scheduled): Letter => ({
    id: row.id,
    title: t('later.letter.to', { name: partnerName }),
    body: row.body,
    lines: [when(row), describeRepeat(row.repeat, row.weekdays, row.until_date)].filter(
      (line): line is string => !!line,
    ),
    status: row.status === 'active' ? 'waiting' : 'paused',
  });

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <ScrollView
        // Hidden from screen readers while a message covers it.
        importantForAccessibility={letter ? 'no-hide-descendants' : 'auto'}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + Spacing.two,
            // Room to scroll the last card above the floating button.
            paddingBottom: insets.bottom + Spacing.four + (canWrite ? Spacing.six : 0),
          },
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
          <DeliveredList
            spaceId={id}
            tab={tab}
            partnerName={partnerName}
            delivered={delivered}
            onOpen={setTapped}
          />
        ) : loading ? (
          <>
            <Skeleton height={96} radius={Radius.xl} />
            <Skeleton height={96} radius={Radius.xl} />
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
          />
        ) : (
          <>
            <AppText variant="caption" color="textSecondary">
              {countLabel(list.length)}
            </AppText>
            {list.map((row) => (
              <LetterCard
                key={row.id}
                body={row.body}
                status={row.status === 'active' ? 'waiting' : 'paused'}
                read={false}
                onOpen={() => setTapped(scheduledLetter(row))}
                actions={
                  <>
                    <CardAction label={t('common.edit')} onPress={() => edit(row)} />
                    <CardAction
                      label={t(row.status === 'active' ? 'later.pause' : 'later.resume')}
                      busy={busy === row.id}
                      onPress={() =>
                        void run(row.id, () => setScheduledPaused(row.id, row.status === 'active'))
                      }
                    />
                    <CardAction label={t('common.delete')} onPress={() => setCancelling(row.id)} />
                  </>
                }
              >
                {when(row) ? <AppText variant="label">{when(row)}</AppText> : null}
                <AppText variant="caption" color="textSecondary">
                  {describeRepeat(row.repeat, row.weekdays, row.until_date)}
                </AppText>
              </LetterCard>
            ))}
          </>
        )}
      </ScrollView>
      {canWrite ? (
        <View
          pointerEvents="box-none"
          style={[styles.floating, { bottom: insets.bottom + Spacing.three }]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('later.new')}
            onPress={write}
            style={({ pressed }) => [
              styles.write,
              { backgroundColor: theme.couple },
              elevation('mid', dark),
              pressed && styles.pressed,
            ]}
          >
            <Icon name="clock-plus-outline" size={22} color={theme.onPrimary} />
            <AppText variant="bodyStrong" style={{ color: theme.onPrimary }}>
              {t('later.new')}
            </AppText>
          </Pressable>
        </View>
      ) : null}
      {letter ? <LetterPopup key={letter.id} letter={letter} onClose={closeLetter} /> : null}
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
  floating: { position: 'absolute', start: 0, end: 0, alignItems: 'center' },
  write: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: Sizes.buttonPrimary + Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.pill,
  },
  pressed: { opacity: 0.85 },
});
