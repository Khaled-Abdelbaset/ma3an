import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, Card, EmptyState, ScreenHeader, Skeleton } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useMyRoom } from '@/features/room/use-my-room';
import { renewInviteCode } from '@/features/spaces/api';
import { formatInviteCode, isInvitable, shareMessage } from '@/features/spaces/logic';
import { useSpaces } from '@/features/spaces/use-spaces';
import { useTheme } from '@/hooks/use-theme';
import { spaceAccent } from '@/lib/space-accent';
import { useTranslation } from '@/i18n/use-translation';

/** F6: show the code, share it through the Android share sheet, or replace it (owner only). */
export default function InviteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { spaces, loading, reload } = useSpaces();
  // The Room is not in the Tasks list (MA3-322): its code comes from its own query.
  const { data: room, refetch: reloadRoom } = useMyRoom();
  const space =
    spaces.find((s) => s.id === id) ??
    (room && room.id === id ? { ...room, type: 'couple' as const } : undefined);
  // The new code is shown at once; the list is reloaded in the background to confirm it.
  const [renewedCode, setRenewedCode] = useState<string | null>(null);
  const [renewing, setRenewing] = useState(false);
  const [copied, setCopied] = useState(false);
  const code = renewedCode ?? space?.inviteCode ?? null;

  async function copy() {
    if (!code) return;
    try {
      // expo-clipboard is a native module: absent in a build made before it was added.
      const Clipboard = await import('expo-clipboard');
      await Clipboard.setStringAsync(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      Alert.alert(t('invite.shareFailed'), t('error.tryAgain'));
    }
  }

  async function share() {
    if (!space || !code) return;
    try {
      await Share.share({ message: shareMessage(code, space.title) });
    } catch {
      Alert.alert(t('invite.shareFailed'), t('error.tryAgain'));
    }
  }

  function confirmRenew() {
    if (!space) return;
    Alert.alert(t('invite.newCode'), t('invite.renewConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('invite.newCode'),
        onPress: async () => {
          setRenewing(true);
          const result = await renewInviteCode(space.id);
          setRenewing(false);
          if (result.error !== null) {
            Alert.alert(t('invite.renewFailed'), result.error);
            reload();
            void reloadRoom();
            return;
          }
          setRenewedCode(result.data);
          reload();
          void reloadRoom();
        },
      },
    ]);
  }

  const invitable = space ? isInvitable(space.type) : false;

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
        ]}
      >
        <ScreenHeader
          title={t('invite.title')}
          subtitle={
            space && invitable ? t('homeR4.inviteSubtitle', { title: space.title }) : undefined
          }
          onBack={() => router.back()}
        />

        {!space ? (
          loading ? (
            <Skeleton height={160} radius={Radius.lg} />
          ) : (
            <EmptyState icon="help-circle-outline" title={t('invite.notFound')} />
          )
        ) : !invitable ? (
          <EmptyState icon="account-outline" title={t('invite.personal')} />
        ) : (
          <>
            <Card variant="soft" accent={space.type} style={styles.codeCard}>
              <AppText variant="label" color="textSecondary">
                {t('homeR4.inviteCodeCaption')}
              </AppText>
              <AppText
                variant="display"
                selectable
                style={[styles.code, { color: spaceAccent(space.type, theme).text }]}
                accessibilityLabel={code ? t('invite.codeLabel', { code }) : undefined}
              >
                {code ? formatInviteCode(code) : '—'}
              </AppText>
              <AppText variant="caption" color="textSecondary" style={styles.centered}>
                {t('invite.hint')}
              </AppText>
            </Card>

            <Button
              title={t('invite.share')}
              icon="share-variant-outline"
              size="lg"
              fullWidth
              onPress={share}
            />
            <Button
              title={copied ? t('invite.copied') : t('invite.copy')}
              icon={copied ? 'check' : 'content-copy'}
              variant="secondary"
              size="lg"
              fullWidth
              onPress={copy}
            />
            {space.isOwner ? (
              <Button
                title={t('invite.newCode')}
                icon="refresh"
                variant="outline"
                size="lg"
                fullWidth
                loading={renewing}
                onPress={confirmRenew}
              />
            ) : (
              <AppText variant="caption" color="textSecondary" style={styles.centered}>
                {t('homeR4.inviteOwnerOnly')}
              </AppText>
            )}
            <Button
              title={t('common.done')}
              variant="ghost"
              fullWidth
              onPress={() => router.back()}
            />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  codeCard: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.four,
    borderRadius: Radius.xl,
  },
  // The code is Latin letters and digits: keep it left-to-right and widely spaced.
  code: { writingDirection: 'ltr', letterSpacing: 8, textAlign: 'center' },
  centered: { textAlign: 'center' },
});
