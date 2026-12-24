import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { MinTarget, Spacing, hitSlopFor } from '@/constants/theme';
import { useTranslation } from '@/i18n';

/** Under a message that waits for the network (MS8): why, and a way to give up on it. */
export function WaitingNote({ onCancel }: { onCancel: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      <AppText variant="caption" color="textSecondary" style={styles.text}>
        {t('room.waitingNote')}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('room.cancelWaiting')}
        hitSlop={hitSlopFor(MinTarget - Spacing.three)}
        onPress={onCancel}
      >
        <AppText variant="label" color="textSecondary">
          {t('common.cancel')}
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, maxWidth: '82%' },
  text: { flexShrink: 1 },
});
