import { useEffect, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, View } from 'react-native';

import { MinTarget, Radius, Spacing, elevation } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { useMotion } from '@/lib/motion';

import { Icon, type IconName } from './icon';
import { AppText } from './text';
import { useSoftTone } from './soft';

export type DropdownItem = {
  icon: IconName;
  label: string;
  /** Spoken instead of the label, where the label is playful. */
  accessibilityLabel?: string;
  onPress: () => void;
};

export type DropdownMenuProps = {
  visible: boolean;
  /** How far from the top of the window the menu starts: under the button that opened it. */
  top: number;
  items: readonly DropdownItem[];
  /** A tap outside, the back button, or after an item. */
  onClose: () => void;
};

/**
 * A small rounded menu at the end of the line (the other corner in Arabic): an icon and a few
 * words a row, no title and no cancel.
 */
export function DropdownMenu({ visible, top, items, onClose }: DropdownMenuProps) {
  const theme = useTheme();
  const tone = useSoftTone();
  const teal = tone === 'teal';
  const scheme = useColorScheme();
  const { policy, duration } = useMotion();
  const [grow] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!visible) return;
    grow.setValue(0);
    Animated.timing(grow, { toValue: 1, duration: duration(150), useNativeDriver: true }).start();
  }, [visible, grow, duration]);

  const scale = policy.transforms
    ? grow.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] })
    : 1;
  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={onClose}
    >
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('common.close')}
      />
      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.menu,
          { top, backgroundColor: teal ? theme.surface : theme.pill, borderColor: theme.border },
          tone !== null && { borderWidth: 0 },
          elevation('high', scheme === 'dark'),
          { opacity: grow, transform: [{ scale }] },
        ]}
      >
        {items.map((item) => (
          <Pressable
            key={item.label}
            accessibilityRole="menuitem"
            accessibilityLabel={item.accessibilityLabel ?? item.label}
            android_ripple={{ color: theme.backgroundSelected }}
            onPress={() => {
              onClose();
              item.onPress();
            }}
            style={styles.item}
          >
            <View style={[styles.icon, !teal && { backgroundColor: theme.blush }]}>
              <Icon name={item.icon} size={18} color={teal ? 'primaryText' : 'onBlush'} />
            </View>
            <AppText style={styles.label}>{item.label}</AppText>
          </Pressable>
        ))}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  menu: {
    position: 'absolute',
    end: Spacing.two,
    minWidth: 200,
    maxWidth: '86%',
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.xl,
    paddingVertical: Spacing.two,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.snug,
    minHeight: MinTarget,
    paddingHorizontal: Spacing.snug,
  },
  icon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  label: { flexShrink: 1 },
});
