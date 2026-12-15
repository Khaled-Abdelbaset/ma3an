import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Share, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { PrimaryButton } from '@/features/auth/components/auth-form';
import { renewInviteCode } from '@/features/spaces/api';
import { formatInviteCode, isInvitable, shareMessage } from '@/features/spaces/logic';
import { useSpaces } from '@/features/spaces/use-spaces';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** F6: show the code, share it through the Android share sheet, or replace it (owner only). */
export default function InviteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { spaces, loading, reload } = useSpaces();
  const space = spaces.find((s) => s.id === id);
  // The new code is shown at once; the list is reloaded in the background to confirm it.
  const [renewedCode, setRenewedCode] = useState<string | null>(null);
  const [renewing, setRenewing] = useState(false);
  const code = renewedCode ?? space?.inviteCode ?? null;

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
            return;
          }
          setRenewedCode(result.data);
          reload();
        },
      },
    ]);
  }

  const invitable = space ? isInvitable(space.type) : false;

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: t('invite.title') }} />
      {!space ? (
        <ThemedText themeColor="textSecondary">{loading ? '' : t('invite.notFound')}</ThemedText>
      ) : !invitable ? (
        <ThemedText themeColor="textSecondary">{t('invite.personal')}</ThemedText>
      ) : (
        <>
          <ThemedText type="subtitle">{space.title}</ThemedText>
          <ThemedText themeColor="textSecondary">{t('invite.hint')}</ThemedText>
          <ThemedView style={[styles.codeBox, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText
              type="title"
              selectable
              style={styles.code}
              accessibilityLabel={code ? t('invite.codeLabel', { code }) : undefined}
            >
              {code ? formatInviteCode(code) : '—'}
            </ThemedText>
          </ThemedView>
          <PrimaryButton title={t('invite.share')} onPress={share} />
          {space.isOwner ? (
            <PrimaryButton title={t('invite.newCode')} onPress={confirmRenew} loading={renewing} />
          ) : null}
          <ThemedText type="linkPrimary" onPress={() => router.back()} style={styles.done}>
            {t('common.done')}
          </ThemedText>
        </>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: Spacing.four, gap: Spacing.three, justifyContent: 'center' },
  codeBox: { borderRadius: 16, padding: Spacing.four, alignItems: 'center' },
  // The code is Latin letters and digits: keep it left-to-right and widely spaced.
  code: { writingDirection: 'ltr', letterSpacing: 6 },
  done: { textAlign: 'center' },
});
