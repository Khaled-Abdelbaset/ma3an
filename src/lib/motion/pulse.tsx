import type { ReactNode } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';

import { usePulse, type PulseOptions } from './hooks';

/**
 * Wraps children in a gently pulsing view (a warm "your partner just finished" beat, a waiting
 * ring). Built on React Native `Animated` with the native driver: it runs off the JS thread and
 * needs no Reanimated worklet. Still under reduced motion.
 */
export function Pulse({
  children,
  style,
  ...options
}: PulseOptions & { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const pulse = usePulse(options);
  return <Animated.View style={[style, pulse]}>{children}</Animated.View>;
}
