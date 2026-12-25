import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Icon } from '@/components/ui';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

import { BOARD } from '../palette';
import { useBeat } from './use-beat';

const Line = Animated.createAnimatedComponent(Path);
export const THREAD_HEIGHT = 34;
const DRAW_MS = 1600;

/**
 * The love string from one status circle to the other: it draws itself when the Room opens, and
 * a heart beats where the two halves meet. It draws once, so it costs nothing while drawing.
 */
export function LoveThread() {
  const [width, setWidth] = useState(0);
  const reduced = useReducedMotion();
  const [drawn] = useState(() => new Animated.Value(0));
  const beat = useBeat(1.35);
  // A little longer than the curve itself, so the dash always covers it.
  const length = width * 1.4;

  useEffect(() => {
    if (width === 0) return;
    const draw = Animated.timing(drawn, {
      toValue: 1,
      duration: reduced ? 0 : DRAW_MS,
      // An SVG property: the native driver cannot animate it.
      useNativeDriver: false,
    });
    draw.start();
    return () => draw.stop();
  }, [width, reduced, drawn]);

  const w = width;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={styles.thread}
    >
      {w > 0 ? (
        <Svg width={w} height={THREAD_HEIGHT}>
          <Line
            d={`M 0 10 C ${w * 0.25} 40 ${w * 0.4} -6 ${w / 2} 18 C ${w * 0.6} 40 ${w * 0.75} -6 ${w} 12`}
            fill="none"
            stroke={BOARD.accent}
            strokeWidth={2}
            strokeLinecap="round"
            strokeDasharray={[length, length]}
            strokeDashoffset={drawn.interpolate({ inputRange: [0, 1], outputRange: [length, 0] })}
          />
        </Svg>
      ) : null}
      <Animated.View style={[styles.heart, { transform: [{ scale: beat }] }]}>
        <Icon name="heart" size={16} color={BOARD.accent} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  thread: { alignSelf: 'stretch', height: THREAD_HEIGHT },
  heart: { position: 'absolute', top: 10, start: 0, end: 0, alignItems: 'center' },
});
