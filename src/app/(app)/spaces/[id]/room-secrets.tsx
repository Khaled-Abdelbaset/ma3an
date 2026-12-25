import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  Dialog,
  EmptyState,
  ScreenHeader,
  Skeleton,
} from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { showSecretsOf } from '@/features/room/active-room';
import { describeMoment } from '@/features/room/scheduled/logic';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { takeBackSecret } from '@/features/secret/api';
import { Envelope } from '@/features/secret/components/envelope';
import { SecretPopup } from '@/features/secret/components/secret-popup';
import { isSealed, splitSecrets, type Secret } from '@/features/secret/logic';
import { isUnshown } from '@/features/secret/open-requests';
import { useSecrets } from '@/features/secret/use-secrets';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

/**
 * MA3-11 (SM1): the secrets waiting for me, opened one by one, and a small history of who sent
 * one and when it was opened. The words are never here.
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
  // Read when the list changes: one whose time just ran out only refuses once it is tapped.
  const [now] = useState(() => Date.now());
  const close = useCallback(() => setOpening(null), []);
  useFocusEffect(useCallback(() => showSecretsOf(id), [id]));

  const { forMe, history } = splitSecrets(list ?? [], userId, isUnshown, now);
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

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <View
        style={styles.flex}
        // Hidden from screen readers while a secret covers it.
        importantForAccessibility={opening ? 'no-hide-descendants' : 'auto'}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
          ]}
        >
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
                    {kindName(secret) ? (
                      <AppText variant="caption">{kindName(secret)}</AppText>
                    ) : null}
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
                <AppText variant="heading" accessibilityRole="header">
                  {t('secret.history')}
                </AppText>
              ) : null}
              {history.map((secret) => {
                const mine = secret.sender_id === userId;
                const sealed = isSealed(secret);
                return (
                  <View
                    key={secret.id}
                    style={[styles.past, { backgroundColor: theme.surfaceSoft }]}
                  >
                    <View style={styles.row}>
                      <Envelope width={44} open={!!secret.opened_at} />
                      <View style={styles.flex}>
                        <AppText variant="bodyStrong">
                          {mine
                            ? t('secret.fromMe', { name: partnerName })
                            : t('secret.fromName', { name: nameOf(secret) })}
                        </AppText>
                        {kindName(secret) ? (
                          <AppText variant="caption">{kindName(secret)}</AppText>
                        ) : null}
                        <AppText variant="caption" color={sealed ? 'coupleText' : 'textSecondary'}>
                          {secret.opened_at
                            ? t('secret.openedAt', { time: moment(secret.opened_at) })
                            : t(
                                secret.lost
                                  ? 'keys.secretLost'
                                  : sealed
                                    ? 'secret.waiting'
                                    : 'secret.removedUnopened',
                              )}
                        </AppText>
                      </View>
                      {mine && sealed ? (
                        <Button
                          title={t('secret.takeBack')}
                          variant="ghost"
                          loading={busy === secret.id}
                          onPress={() => setTakingBack(secret.id)}
                        />
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </>
          )}
        </ScrollView>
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
    gap: Spacing.three,
  },
  sealed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.xl + Spacing.two,
  },
  past: { padding: Spacing.three, borderRadius: Radius.xl + Spacing.two },
  pressed: { opacity: 0.7 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.snug },
  empty: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.four },
  text: { textAlign: 'center' },
});
