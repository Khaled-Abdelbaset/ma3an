import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/ui';
import { MinTarget, Radius } from '@/constants/theme';

import { BOARD } from '../palette';

/** A round button of the dark board, at least a full touch target. */
export function BoardButton({
  label,
  onPress,
  icon,
  selected = false,
  disabled = false,
  children,
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  selected?: boolean;
  disabled?: boolean;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        selected && styles.selected,
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={24} color={selected ? BOARD.accent : BOARD.text} /> : null}
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: MinTarget,
    minHeight: MinTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
  },
  selected: { backgroundColor: BOARD.selected },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.35 },
});
