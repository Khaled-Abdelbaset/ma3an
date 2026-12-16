import { Pressable, StyleSheet } from 'react-native';

import { Radius, Sizes, hitSlopFor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';

export type IconButtonProps = {
  icon: IconName;
  /** Required: an icon alone says nothing to a screen reader. */
  accessibilityLabel: string;
  onPress: () => void;
  tone?: 'default' | 'primary' | 'danger';
  disabled?: boolean;
  size?: number;
};

/** A 40dp round (48dp touch area) icon-only button (reorder arrows, rename, delete). */
export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  tone = 'default',
  disabled = false,
  size = 20,
}: IconButtonProps) {
  const theme = useTheme();
  const fg = tone === 'danger' ? 'error' : tone === 'primary' ? 'primaryText' : 'text';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={hitSlopFor(Sizes.iconButton)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      android_ripple={{ color: theme.backgroundSelected, radius: Sizes.iconButton / 2 }}
      style={({ pressed }) => [
        styles.base,
        pressed && { backgroundColor: theme.backgroundElement },
        disabled && styles.disabled,
      ]}
    >
      <Icon name={icon} size={size} color={fg} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: Sizes.iconButton,
    height: Sizes.iconButton,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
  },
  disabled: { opacity: 0.35 },
});
