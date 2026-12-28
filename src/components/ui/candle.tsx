import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { Glow } from './glow';
import { useAmbient, useWarm } from './warm';

/** Uneven beats, so the flame does not look like it is counting. */
const BEATS: readonly [number, number][] = [
  [1, 190],
  [0.25, 150],
  [0.75, 230],
  [0, 170],
  [0.9, 260],
  [0.4, 140],
];

/** A small candle whose flame and light flicker. It burns still with less motion. */
export function Candle({ size = 64 }: { size?: number }) {
  const warm = useWarm();
  const burning = useAmbient();
  const [flicker] = useState(() => new Animated.Value(0.5));

  useEffect(() => {
    if (!burning) {
      flicker.setValue(0.5);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence(
        BEATS.map(([toValue, duration]) =>
          Animated.timing(flicker, {
            toValue,
            duration,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
        ),
      ),
    );
    loop.start();
    return () => loop.stop();
  }, [burning, flicker]);

  const range = (from: number, to: number) =>
    flicker.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  const flame = { width: size * 0.3, height: size * 0.45 };

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.candle, { width: size, height: size }]}
    >
      <Animated.View
        style={[
          styles.light,
          { width: size * 2.4, height: size * 2.4, top: -size * 0.95, opacity: range(0.7, 1) },
        ]}
      >
        <Glow color={warm.goldGlow} opacity={0.6} />
      </Animated.View>
      <Animated.View
        style={[
          flame,
          {
            transformOrigin: 'bottom',
            transform: [
              {
                rotate: flicker.interpolate({ inputRange: [0, 1], outputRange: ['-4deg', '4deg'] }),
              },
              { scaleY: range(0.9, 1.1) },
              { scaleX: range(1.06, 0.94) },
            ],
          },
        ]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 20 30">
          <Path d="M10 0C13 7 19 13 19 20a9 9 0 0 1-18 0C1 13 7 7 10 0Z" fill="#FFB347" />
          <Path d="M10 12c2 4 5 6 5 11a5 5 0 0 1-10 0c0-5 3-7 5-11Z" fill="#FFF0C2" />
        </Svg>
      </Animated.View>
      <Svg width={size * 0.36} height={size * 0.55} viewBox="0 0 20 30">
        <Rect x="9" y="0" width="2" height="6" fill="#4A2E20" />
        <Rect x="1" y="4" width="18" height="26" rx="4" fill="#F4E4C4" />
        <Path
          d="M1 8c3 2 4 1 6 1s3 5 5 1 4-1 7-2V8a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4Z"
          fill="#FFF6E2"
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  candle: { alignSelf: 'center', alignItems: 'center', justifyContent: 'flex-end' },
  light: { position: 'absolute' },
});
