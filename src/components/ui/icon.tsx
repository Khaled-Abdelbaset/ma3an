import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

import { type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

type Props = {
  name: IconName;
  size?: number;
  /** A theme color key, or any color string. */
  color?: ThemeColor | (string & {});
};

/**
 * Decorative icon. It is hidden from screen readers; put the meaning in the parent's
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
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
