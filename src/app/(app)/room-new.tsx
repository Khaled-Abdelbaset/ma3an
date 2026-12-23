import { useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Banner, Button, KeyboardScreen, ScreenHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { NewLockFields, useNewLock } from '@/features/room-lock/components/new-lock-fields';
import { createRoom } from '@/features/room/room-api';
import { useTranslation } from '@/i18n';
import { queryKeys } from '@/lib/query/keys';

/** MA3-322: make the Room. It is created together with its question and date, then shared. */
export default function NewRoomScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const userId = useSession().session?.user.id ?? '';
  const { t } = useTranslation();
  const lock = useNewLock();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    const chosen = lock.read();
    if ('error' in chosen) return setError(chosen.error);
    setBusy(true);
    setError(null);
    const result = await createRoom(chosen.question, chosen.answer);
    if (result.error !== null) {
      setBusy(false);
      return setError(result.error);
    }
    await client.invalidateQueries({ queryKey: queryKeys.myRoom(userId) });
    // Straight to the code the partner joins with.
    router.replace(`/spaces/${result.data}/invite` as Href);
  }

  return (
    <KeyboardScreen
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
      ]}
    >
      <ScreenHeader title={t('room.newTitle')} onBack={() => router.back()} />
      <AppText color="textSecondary">{t('room.newIntro')}</AppText>
      <NewLockFields
        lock={lock}
        questionLabel="roomLock.settings.question"
        answerLabel="roomLock.settings.answer"
      />
      {error ? <Banner tone="error" message={error} /> : null}
      <Button title={t('room.create')} fullWidth size="lg" loading={busy} onPress={create} />
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
});
