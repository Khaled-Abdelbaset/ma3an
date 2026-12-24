import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { MinTarget, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import { BOARD } from '../palette';
import { BoardButton } from './board-button';

/** Back, the partner's nickname then Chat and Settings. */
export function BoardHeader({
  partnerId,
  partnerName,
  onBack,
  onChat,
  onSettings,
}: {
  partnerId: string | undefined;
  partnerName: string;
  onBack: () => void;
  onChat: () => void;
  onSettings: () => void;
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
      <BoardButton
        icon="chat-outline"
        label={t('board.chat')}
        onPress={onChat}
        style={styles.round}
      />
      <BoardButton
        icon="cog-outline"
        label={t('board.settings')}
        onPress={onSettings}
        style={styles.round}
      />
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
  round: { backgroundColor: BOARD.panel, width: MinTarget },
});
