import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { Icon } from './icon';
import { useAmbient, useWarm } from './warm';

/** Where each heart starts (% of the screen), its size and how long one drift takes. */
const HEARTS = [
  { left: 8, top: 22, size: 14, ms: 9000 },
  { left: 82, top: 14, size: 20, ms: 11000 },
  { left: 68, top: 46, size: 11, ms: 8000 },
  { left: 16, top: 62, size: 18, ms: 12500 },
  { left: 88, top: 74, size: 13, ms: 10000 },
  { left: 40, top: 86, size: 16, ms: 13500 },
] as const;

function Heart({ left, top, size, ms, color }: (typeof HEARTS)[number] & { color: string }) {
  const moving = useAmbient();
  const [drift] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!moving) {
      drift.setValue(0);
      return;
    }
    const to = (toValue: number) =>
      Animated.timing(drift, {
        toValue,
        duration: ms / 2,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      });
    const loop = Animated.loop(Animated.sequence([to(1), to(0)]));
    loop.start();
    return () => loop.stop();
  }, [moving, drift, ms]);

  return (
    <Animated.View
      style={[
        styles.heart,
        {
          left: `${left}%`,
          top: `${top}%`,
          transform: [
            { translateY: drift.interpolate({ inputRange: [0, 1], outputRange: [0, -22] }) },
            { rotate: drift.interpolate({ inputRange: [0, 1], outputRange: ['-10deg', '10deg'] }) },
          ],
        },
      ]}
    >
      <Icon name="heart" size={size} color={color} />
    </Animated.View>
  );
}

/** A few faint hearts drifting behind a screen. They rest where they are with less motion. */
export function FloatingHearts() {
  const warm = useWarm();
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      {HEARTS.map((heart) => (
        <Heart key={heart.left} {...heart} color={warm.heart} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ heart: { position: 'absolute', opacity: 0.2 } });
