import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Icon, KeyboardScreen, ListRow, ScreenHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { SafetyCode } from '@/features/crypto/components/safety-code';
import { SoundRows } from '@/features/notifications/components/sound-rows';
import { LockSettings } from '@/features/room-lock/components/lock-settings';
import { useTranslation } from '@/i18n';

import { roomTitle } from '../my-room';
import { RoomNameSheet } from '../name/room-name-sheet';
import { useCoupleRoom } from '../use-couple-room';
import { LeaveRoom } from './leave-room';
import { NicknameSettings } from './nickname-settings';

/** MA3-322: rows only. Each thing is changed on its own screens. */
export function RoomSettings({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { userId, partnerId, partnerName, partnerNickname, myName, roomName, alone } =
    useCoupleRoom(spaceId);
  const [naming, setNaming] = useState(false);

  return (
    <KeyboardScreen
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
      ]}
    >
      <ScreenHeader title={t('roomSettings.title')} onBack={() => router.back()} />
      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          {t('roomHome.name')}
        </AppText>
        <ListRow
          style={openRow}
          leading={<Icon name="home-heart" color="coupleText" />}
          title={roomTitle(roomName, myName, partnerId ? partnerName : null)}
          trailing={<Icon name="pencil-outline" size={20} color="textSecondary" />}
          accessibilityLabel={`${t('common.edit')}: ${t('roomHome.name')}`}
          onPress={() => setNaming(true)}
        />
        {naming ? (
          <RoomNameSheet spaceId={spaceId} saved={roomName} onClose={() => setNaming(false)} />
        ) : null}
      </View>
      <LockSettings spaceId={spaceId} />
      {userId && partnerId ? (
        <NicknameSettings
          spaceId={spaceId}
          partnerId={partnerId}
          userId={userId}
          saved={partnerNickname}
        />
      ) : null}
      {partnerId ? <SafetyCode partnerId={partnerId} /> : null}
      <SoundRows roomOnly />
      <View style={styles.section}>
        <LeaveRoom spaceId={spaceId} alone={alone} row />
        <AppText variant="caption" color="textSecondary">
          {t('roomSettings.leaveHint')}
        </AppText>
      </View>
    </KeyboardScreen>
  );
}

/** A settings row without a fill. */
const openRow = { backgroundColor: 'transparent', paddingHorizontal: 0 } as const;

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.three, gap: Spacing.four },
  section: { gap: Spacing.two },
});
