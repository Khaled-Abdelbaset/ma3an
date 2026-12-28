import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Banner,
  KeyboardScreen,
  TextField,
  WarmButton,
  WarmScreen,
  WarmTitle,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { joinRoom } from '@/features/room/room-api';
import { CODE_LENGTH, normalizeInviteCode, validateInviteCode } from '@/features/spaces/logic';
import { useTranslation } from '@/i18n';
import { queryKeys } from '@/lib/query/keys';

/** MA3-322: join my partner's Room with their code. The Room then asks their question. */
export default function JoinRoomScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const userId = useSession().session?.user.id ?? '';
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join() {
    const invalid = validateInviteCode(code);
    if (invalid) return setError(invalid);
    setBusy(true);
    setError(null);
    const result = await joinRoom(normalizeInviteCode(code));
    if (result.error !== null) {
      setBusy(false);
      return setError(result.error);
    }
    await client.invalidateQueries({ queryKey: queryKeys.myRoom(userId) });
    router.back();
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
          title={t('room.joinTitle')}
          subtitle={t('room.joinIntro')}
          onBack={() => router.back()}
        />
        <TextField
          soft
          label={t('space.join.code')}
          helper={t('homeR4.joinHelper', { length: CODE_LENGTH })}
          value={code}
          onChangeText={(text) => setCode(text.toUpperCase())}
          onSubmitEditing={join}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={12}
          returnKeyType="go"
        />
        {error ? <Banner tone="error" message={error} /> : null}
        <WarmButton title={t('room.join')} loading={busy} onPress={join} />
      </KeyboardScreen>
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  clear: { backgroundColor: 'transparent' },
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
});
