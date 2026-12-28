import { useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Banner,
  KeyboardScreen,
  WarmButton,
  WarmCard,
  WarmScreen,
  WarmTitle,
} from '@/components/ui';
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
    <WarmScreen>
      <KeyboardScreen
        style={styles.clear}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
        ]}
      >
        <WarmTitle
          title={t('room.newTitle')}
          subtitle={t('room.newIntro')}
          onBack={() => router.back()}
        />
        <WarmCard style={styles.card}>
          <NewLockFields
            lock={lock}
            questionLabel="roomLock.settings.question"
            answerLabel="roomLock.settings.answer"
          />
        </WarmCard>
        {error ? <Banner tone="error" message={error} /> : null}
        <WarmButton title={t('room.create')} loading={busy} onPress={create} />
      </KeyboardScreen>
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.three },
  clear: { backgroundColor: 'transparent' },
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
});
