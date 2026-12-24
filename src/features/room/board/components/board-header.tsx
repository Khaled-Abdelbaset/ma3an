import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import type { Unread } from '../../menu/logic';
import { RoomMenu, type RoomPlace } from '../../menu/components/room-menu';
import { BOARD } from '../palette';
import { BoardButton } from './board-button';

/** Back, the partner's nickname, then the Room's menu. */
export function BoardHeader({
  partnerId,
  partnerName,
  unread,
  onBack,
  onOpen,
}: {
  partnerId: string | undefined;
  partnerName: string;
  unread: Unread;
  onBack: () => void;
  onOpen: (place: RoomPlace) => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.bar}>
      <BoardButton icon="arrow-left" label={t('common.back')} onPress={onBack} />
      <View style={styles.title}>
        <AppText variant="heading" accessibilityRole="header" numberOfLines={1} style={styles.name}>
          {partnerId ? partnerName : t('room.title')}
        </AppText>
      </View>
      <RoomMenu unread={unread} onOpen={onOpen} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingBottom: Spacing.two,
  },
  title: { flex: 1 },
  name: { color: BOARD.text },
});
