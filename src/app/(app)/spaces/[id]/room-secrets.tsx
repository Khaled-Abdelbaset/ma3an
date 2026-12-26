import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  Dialog,
  EmptyState,
  ScreenHeader,
  SegmentedControl,
  Skeleton,
} from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { showSecretsOf } from '@/features/room/active-room';
import { describeMoment } from '@/features/room/scheduled/logic';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { takeBackSecret } from '@/features/secret/api';
import { Envelope } from '@/features/secret/components/envelope';
import { HistoryCard, MonthHeader } from '@/features/secret/components/history-rows';
import { SecretPopup } from '@/features/secret/components/secret-popup';
import { historyRows, type HistoryRow, type HistoryTab } from '@/features/secret/history';
import { canOpen, isSealed, opensLeft, splitSecrets, type Secret } from '@/features/secret/logic';
import { isUnshown } from '@/features/secret/open-requests';
import { useSecrets } from '@/features/secret/use-secrets';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

/**
 * MA3-11 (SM1): the secrets waiting for me, opened one by one, and the history of who sent one and
 * when it was opened, by sender and by month. The words are never here.
 */
export default function SecretsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { partnerId, partnerName, alone } = useCoupleRoom(id);
  const { userId, list, loading, error, reload } = useSecrets(id);
  const [opening, setOpening] = useState<string | null>(null);
  const [takingBack, setTakingBack] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [tab, setTab] = useState<HistoryTab>('all');
  // The months tapped open or closed; the rest follow `historyRows`.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  // Read when the list changes: one whose time just ran out only refuses once it is tapped.
  const [now] = useState(() => Date.now());
  const close = useCallback(() => setOpening(null), []);
  useFocusEffect(useCallback(() => showSecretsOf(id), [id]));

  const { forMe, history } = splitSecrets(list ?? [], userId, isUnshown, now);
  const rows = historyRows(history, userId, tab, toggled);
  // Someone who left the Room since keeps no name here.
  const nameOf = (secret: Secret) =>
    secret.sender_id === partnerId ? partnerName : t('common.member');
  // Words need no label.
  const kindName = (secret: Secret) =>
    secret.kind === 'voice'
      ? t('secret.kind.voiceNote')
      : secret.kind === 'sticker'
        ? t('secret.kind.stickerNote')
        : null;
  const moment = (at: string) => describeMoment(new Date(at));
  const write = () => router.push(`/spaces/${id}/room-secret` as Href);

  async function takeBack(secretId: string) {
    setBusy(secretId);
    setFailed(null);
    const result = await takeBackSecret(secretId);
    setBusy(null);
    setFailed(result.error);
    reload();
  }

  function renderRow({ item }: { item: HistoryRow }) {
    if (item.type === 'month') {
      return (
        <MonthHeader
          month={item.month}
          count={item.count}
          open={item.open}
          onPress={() => setToggled((now) => ({ ...now, [item.month]: !item.open }))}
        />
      );
    }
    const { secret } = item;
    const mine = secret.sender_id === userId;
    const sealed = isSealed(secret);
    const left = opensLeft(secret);
    const status = secret.lost
      ? t('keys.secretLost')
      : secret.opened_at
        ? t('secret.openedAt', { time: moment(secret.opened_at) })
        : t(sealed ? 'secret.waiting' : 'secret.removedUnopened');
    return (
      <HistoryCard
        mine={mine}
        title={
          mine
            ? t('secret.fromMe', { name: partnerName })
            : t('secret.fromName', { name: nameOf(secret) })
        }
        kind={kindName(secret)}
        status={
          // Mine shows how many openings my partner still has.
          mine && left > 0 && !sealed && !secret.lost
            ? `${status} · ${t('secret.opensLeft', { n: formatNumber(left) })}`
            : status
        }
        openAgain={
          left > 0 && canOpen(secret, userId, false, now)
            ? {
                label: t('secret.openAgain', { n: formatNumber(left) }),
                onPress: () => setOpening(secret.id),
              }
            : undefined
        }
        waiting={sealed}
        opened={!!secret.opened_at}
        takeBack={
          mine && sealed
            ? {
                label: t('secret.takeBack'),
                busy: busy === secret.id,
                onPress: () => setTakingBack(secret.id),
              }
            : undefined
        }
      />
    );
  }

  // Everything above the history's rows.
  const top = (
    <View style={styles.top}>
      <ScreenHeader title={t('secret.title')} onBack={() => router.back()} />
      {failed ? <Banner tone="error" message={failed} /> : null}
      {alone ? <Banner tone="warning" message={t('room.err.noPartner')} /> : null}

      {loading ? (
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
      ) : (
        <>
          {forMe.length > 0 ? (
            <AppText variant="heading" accessibilityRole="header">
              {t('secret.forYou')}
            </AppText>
          ) : null}
          {forMe.map((secret) => (
            <Pressable
              key={secret.id}
              accessibilityRole="button"
              accessibilityLabel={`${t('secret.fromName', { name: nameOf(secret) })}. ${kindName(secret) ? `${kindName(secret)}. ` : ''}${moment(secret.sent_at)}. ${t('secret.tapToOpen')}`}
              onPress={() => setOpening(secret.id)}
              style={({ pressed }) => [
                styles.sealed,
                { backgroundColor: theme.coupleSoft },
                pressed && styles.pressed,
              ]}
            >
              <Envelope width={72} />
              <View style={styles.flex}>
                <AppText variant="bodyStrong">
                  {t('secret.fromName', { name: nameOf(secret) })}
                </AppText>
                {kindName(secret) ? <AppText variant="caption">{kindName(secret)}</AppText> : null}
                <AppText variant="caption" color="textSecondary">
                  {moment(secret.sent_at)}
                </AppText>
                <AppText variant="label" color="coupleText">
                  {t('secret.tapToOpen')}
                </AppText>
              </View>
            </Pressable>
          ))}

          {forMe.length === 0 && history.length === 0 ? (
            <View style={styles.empty}>
              <Envelope width={140} />
              <AppText variant="heading" style={styles.text}>
                {t('secret.emptyTitle')}
              </AppText>
              <AppText color="textSecondary" style={styles.text}>
                {t('secret.emptyMessage', { name: partnerName })}
              </AppText>
            </View>
          ) : null}
          {alone ? null : (
            <Button
              title={t('secret.write')}
              icon="email-seal-outline"
              size="lg"
              fullWidth
              onPress={write}
            />
          )}

          {history.length > 0 ? (
            <>
              <AppText variant="heading" accessibilityRole="header">
                {t('secret.history')}
              </AppText>
              <SegmentedControl<HistoryTab>
                accessibilityLabel={t('secret.tabsLabel')}
                value={tab}
                onChange={setTab}
                options={[
                  { value: 'all', label: t('secret.tab.all') },
                  { value: 'mine', label: t('secret.tab.mine') },
                  { value: 'theirs', label: t('secret.tab.theirs', { name: partnerName }) },
                ]}
              />
              {rows.length === 0 ? (
                <AppText color="textSecondary" style={styles.text}>
                  {t('secret.tabEmpty')}
                </AppText>
              ) : null}
            </>
          ) : null}
        </>
      )}
    </View>
  );

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <View
        style={styles.flex}
        // Hidden from screen readers while a secret covers it.
        importantForAccessibility={opening ? 'no-hide-descendants' : 'auto'}
      >
        {/* A list, so a long history only draws the rows on screen. */}
        <FlatList
          data={rows}
          keyExtractor={(row) => row.key}
          renderItem={renderRow}
          // An element, not a component: the header keeps its state between renders.
          ListHeaderComponent={top}
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
          ]}
        />
      </View>

      {opening ? (
        <SecretPopup key={opening} spaceId={id} secretId={opening} onClose={close} />
      ) : null}

      <Dialog
        visible={takingBack !== null}
        title={t('secret.takeBackTitle')}
        message={t('secret.takeBackMessage', { name: partnerName })}
        onDismiss={() => setTakingBack(null)}
        actions={[
          {
            label: t('secret.takeBack'),
            variant: 'danger',
            onPress: () => {
              const secretId = takingBack;
              setTakingBack(null);
              if (secretId) void takeBack(secretId);
            },
          },
          {
            label: t('secret.leaveIt'),
            variant: 'ghost',
            onPress: () => setTakingBack(null),
          },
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
    gap: Spacing.two,
  },
  top: { gap: Spacing.three },
  sealed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.xl + Spacing.two,
  },
  pressed: { opacity: 0.7 },
  empty: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.four },
  text: { textAlign: 'center' },
});
