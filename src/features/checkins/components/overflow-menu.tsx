import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Icon, type IconName } from '@/components/ui';
import { elevation, MinTarget, Radius, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

export type MenuItem = { key: string; label: string; icon: IconName; onPress: () => void };

/** The "⋮" button for a screen header. Opens through `OverflowMenu`. */
export function MenuButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('todayUi.menu')}
      hitSlop={4}
      style={styles.button}
    >
      <Icon name="dots-vertical" size={24} />
    </Pressable>
  );
}

/** A small menu anchored to the top end corner. Tapping outside or going back closes it. */
export function OverflowMenu({
  visible,
  items,
  onClose,
}: {
  visible: boolean;
  items: MenuItem[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  // A Modal is its own window: it does not inherit the screen's insets, so read them here.
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <Pressable
        accessibilityLabel={t('common.close')}
        onPress={onClose}
        style={[
          styles.backdrop,
          { backgroundColor: theme.overlay, paddingTop: insets.top + Spacing.two },
        ]}
      >
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            { backgroundColor: theme.surface, borderColor: theme.border },
            elevation('high', dark),
          ]}
        >
          {items.map((item) => (
            <Pressable
              key={item.key}
              accessibilityRole="menuitem"
              accessibilityLabel={item.label}
              android_ripple={{ color: theme.backgroundSelected }}
              onPress={() => {
                onClose();
                item.onPress();
              }}
              style={styles.item}
            >
              <Icon name={item.icon} size={22} color="primaryText" />
              <AppText variant="bodyStrong">{item.label}</AppText>
            </Pressable>
          ))}
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  button: {
    width: MinTarget,
    height: MinTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: { flex: 1, alignItems: 'flex-end', paddingHorizontal: Spacing.three },
  sheet: {
    minWidth: 220,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingVertical: Spacing.one,
    overflow: 'hidden',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: MinTarget,
    paddingHorizontal: Spacing.three,
  },
});
