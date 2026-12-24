import { useEffect, useState, type ReactNode } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { easingFor, particleBudget, useMotion } from '@/lib/motion';

const DISSOLVE_MS = 600;
const COLUMNS = 8;
const ROWS = 5;
const SIZE = 9;

type Props = {
  /** Starts the dissolve. */
  gone: boolean;
  onGone: () => void;
  children: ReactNode;
};

/**
 * MA3-11 (MO6): what it wraps breaks into wax-coloured flecks that drift up and fade, in about
 * 600 ms. Under "remove animations" it is a short fade with no flecks. Drawn with Animated: the
 * installed build has no Skia.
 */
export function Dissolve({ gone, onGone, children }: Props) {
  const theme = useTheme();
  const { reduced, duration } = useMotion();
  const [progress] = useState(() => new Animated.Value(0));
  const count = particleBudget(COLUMNS * ROWS, reduced);

  useEffect(() => {
    if (!gone) return;
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: duration(DISSOLVE_MS),
      easing: easingFor('exit'),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished) onGone();
    });
    return () => animation.stop();
  }, [gone, onGone, duration, progress]);

  return (
    <View style={styles.box}>
      <Animated.View
        style={[
          styles.box,
          {
            opacity: progress.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 0, 0] }),
          },
        ]}
      >
        {children}
      </Animated.View>
      {gone ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {Array.from({ length: count }, (_, i) => {
            const column = i % COLUMNS;
            const row = Math.floor(i / COLUMNS);
            // Scattered but the same every time: no randomness in a render.
            const dx = (column - (COLUMNS - 1) / 2) * 14 + ((i * 37) % 29) - 14;
            const dy = -30 - ((i * 53) % 71);
            return (
              <Animated.View
                key={i}
                style={[
                  styles.fleck,
                  {
                    left: `${((column + 0.5) / COLUMNS) * 100}%`,
                    top: `${((row + 0.5) / ROWS) * 100}%`,
                    backgroundColor: i % 3 === 0 ? theme.couple : theme.coupleSoft,
                    opacity: progress.interpolate({
                      inputRange: [0, 0.15, 1],
                      outputRange: [0, 1, 0],
                    }),
                    transform: [
                      {
                        translateX: progress.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, dx],
                        }),
                      },
                      {
                        translateY: progress.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, dy],
                        }),
                      },
                    ],
                  },
                ]}
              />
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, alignSelf: 'stretch' },
  fleck: { position: 'absolute', width: SIZE, height: SIZE, borderRadius: 2 },
});
