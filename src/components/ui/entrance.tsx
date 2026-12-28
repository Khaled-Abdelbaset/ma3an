import type { ReactNode } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';

import { motion, useFadeIn } from '@/lib/motion';

/**
 * A card arriving gently: it fades in and rises a little, each `index` a moment after the one
 * before. With less motion it only fades.
 */
export function Entrance({
  index = 0,
  children,
  style,
}: {
  index?: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const fade = useFadeIn({
    delay: Math.min(index, 6) * 70,
    duration: motion.slow,
    rise: 14,
  });
  return <Animated.View style={[fade, style]}>{children}</Animated.View>;
}
