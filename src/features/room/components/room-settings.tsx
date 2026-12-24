import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, KeyboardScreen, ScreenHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { LockSettings } from '@/features/room-lock/components/lock-settings';
import { useTranslation } from '@/i18n';

import { useCoupleRoom } from '../use-couple-room';
import { LeaveRoom } from './leave-room';
import { NicknameSettings } from './nickname-settings';

/** MA3-322: rows only. Each thing is changed on its own screens. */
export function RoomSettings({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { userId, partnerId, partnerNickname, alone } = useCoupleRoom(spaceId);

  return (
    <KeyboardScreen
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
      ]}
    >
      <ScreenHeader title={t('roomSettings.title')} onBack={() => router.back()} />
      <LockSettings spaceId={spaceId} />
      {userId && partnerId ? (
        <NicknameSettings
          spaceId={spaceId}
          partnerId={partnerId}
          userId={userId}
          saved={partnerNickname}
        />
      ) : null}
      <View style={styles.section}>
        <LeaveRoom spaceId={spaceId} alone={alone} row />
        <AppText variant="caption" color="textSecondary">
          {t('roomSettings.leaveHint')}
        </AppText>
      </View>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.three, gap: Spacing.four },
  section: { gap: Spacing.two },
});
