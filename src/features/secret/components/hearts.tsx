import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui';
import { BOARD } from '@/features/room/board/palette';
import { particleBudget, useMotion } from '@/lib/motion';

import { OPENING } from '../logic';
import { PAPER } from '../night';

const COUNT = 16;
const FLOAT_MS = 5200;
const COLORS = [BOARD.accent, PAPER.pocket, BOARD.fresh];

/** Hearts that float up from the letter, once, swaying a little. None with "remove animations". */
export function Hearts() {
  const { reduced } = useMotion();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      // With the letter.
      delay: OPENING.seal + OPENING.flap,
      duration: FLOAT_MS,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [progress]);

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      {Array.from({ length: particleBudget(COUNT, reduced) }, (_, i) => {
        // Scattered but the same every time: no randomness in a render.
        const start = ((i * 7) % COUNT) / COUNT / 2;
        const end = start + 0.5;
        const middle = (start + end) / 2;
        const sway = ((i * 37) % 41) - 20;
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: `${10 + ((i * 53) % 80)}%`,
              top: `${52 + ((i * 29) % 16)}%`,
              opacity: progress.interpolate({
                inputRange: [start, start + 0.08, middle, end],
                outputRange: [0, 0.9, 0.7, 0],
                extrapolate: 'clamp',
              }),
              transform: [
                {
                  translateY: progress.interpolate({
                    inputRange: [start, end],
                    outputRange: [0, -260 - ((i * 31) % 120)],
                    extrapolate: 'clamp',
                  }),
                },
                {
                  translateX: progress.interpolate({
                    inputRange: [start, middle, end],
                    outputRange: [0, sway, -sway / 2],
                    extrapolate: 'clamp',
                  }),
                },
              ],
            }}
          >
            <Icon name="heart" size={12 + ((i * 11) % 15)} color={COLORS[i % COLORS.length]} />
          </Animated.View>
        );
      })}
    </View>
  );
}
