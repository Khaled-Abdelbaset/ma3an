import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { I18nManager } from 'react-native';

import { type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { isMirroredIcon } from '@/lib/direction';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

type Props = {
  name: IconName;
  size?: number;
  /** A theme color key, or any color string. */
  color?: ThemeColor | (string & {});
};

/**
 * Decorative icon. Icons that point along the reading direction (arrows, undo, logout) are
 * flipped in right-to-left. It is hidden from screen readers; put the meaning in the parent's
 * accessibilityLabel.
 */
export function Icon({ name, size = 24, color = 'text' }: Props) {
  const theme = useTheme();
  const resolved = color in theme ? theme[color as ThemeColor] : color;
  return (
    <MaterialCommunityIcons
      name={name}
      size={size}
      color={resolved}
      style={
        I18nManager.isRTL && isMirroredIcon(name) ? { transform: [{ scaleX: -1 }] } : undefined
      }
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
