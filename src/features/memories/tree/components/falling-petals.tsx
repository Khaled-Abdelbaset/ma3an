import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

const COLORS = ['#f3a5b0', '#fcc9cb', '#e27f95', '#ffe2dd'];

/** A fixed scatter from the index, so a render never moves a petal. */
const part = (index: number, step: number) => (index * step) % 1;

function Petal({ index, k }: { index: number; k: number }) {
  const fall = useSharedValue(0);
  const x = (110 + part(index + 1, 0.618) * 560) * k;
  const from = (260 + part(index + 1, 0.414) * 200) * k;
  const to = (690 + part(index + 1, 0.732) * 60) * k;
  const size = (9 + part(index + 1, 0.271) * 7) * k;
  const duration = 7000 + part(index + 1, 0.577) * 6000;
  const delay = part(index + 1, 0.839) * 9000;

  useEffect(() => {
    fall.set(withDelay(delay, withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1)));
    return () => cancelAnimation(fall);
  }, [fall, delay, duration]);

  const style = useAnimatedStyle(() => {
    const t = fall.get();
    return {
      opacity: Math.min(1, t * 8, (1 - t) * 5),
      transform: [
        { translateX: Math.sin(t * Math.PI * 4 + index) * 22 * k },
        { translateY: t * (to - from) },
        { rotate: `${t * 540 + index * 47}deg` },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.petal,
        {
          left: x,
          top: from,
          width: size,
          height: size * 0.66,
          borderRadius: size,
          borderTopLeftRadius: 0,
          backgroundColor: COLORS[index % COLORS.length],
        },
        style,
      ]}
    />
  );
}

/** Petals drifting down to the island. Not mounted when motion is reduced. */
export function FallingPetals({ count, k }: { count: number; k: number }) {
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {Array.from({ length: count }, (_, index) => (
        <Petal key={index} index={index} k={k} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  petal: { position: 'absolute' },
});
