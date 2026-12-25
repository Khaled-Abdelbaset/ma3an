import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import type { Memory } from '../../types';
import { KEEPSAKE_SIZE, type Slot } from '../layout';
import type { Keepsake } from '../logic';
import { Ornament } from './ornaments';

/** Degrees to each side, and the time of one swing. Neighbours differ, so they do not march. */
const SWING = [2.6, 1.9, 3.1, 2.2, 2.8, 1.7, 2.4, 3];
const PERIOD_MS = [2900, 3400, 2600, 3100, 3700, 2800, 3300, 3000];

function Rope({ width, length, bend }: { width: number; length: number; bend: number }) {
  const mid = width / 2;
  const d = `M ${mid} 0 Q ${mid + bend} ${length / 2} ${mid} ${length}`;
  return (
    <Svg width={width} height={length}>
      {/* Two strokes, the upper one broken, read as a twisted cord. */}
      <Path d={d} stroke="#80572f" strokeWidth={2.4} fill="none" />
      <Path d={d} stroke="#e8cba0" strokeWidth={1.3} strokeDasharray={[3, 2.5]} fill="none" />
      <Circle cx={mid} cy={2.5} r={2.6} fill="#c89a68" />
    </Svg>
  );
}

export function Hanging({
  slot,
  index,
  kind,
  memory,
  k,
  still,
  label,
  onPress,
}: {
  slot: Slot;
  index: number;
  kind: Keepsake;
  memory: Memory;
  /** Screen points per picture unit. */
  k: number;
  /** Reduced motion, or the screen is not the one in front. */
  still: boolean;
  label: string;
  onPress: () => void;
}) {
  const swing = SWING[index % SWING.length];
  const period = PERIOD_MS[index % PERIOD_MS.length];
  const side = index % 2 ? -1 : 1;
  const angle = useSharedValue(0);

  useEffect(() => {
    if (still) {
      cancelAnimation(angle);
      angle.set(0);
      return;
    }
    const ease = Easing.inOut(Easing.sin);
    angle.set(
      withSequence(
        withTiming(side * swing, { duration: period / 2, easing: Easing.out(Easing.sin) }),
        withRepeat(withTiming(-side * swing, { duration: period, easing: ease }), -1, true),
      ),
    );
    return () => cancelAnimation(angle);
  }, [still, angle, side, swing, period]);

  const sway = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.get()}deg` }] }));

  const width = KEEPSAKE_SIZE[kind].width * k;
  const length = (slot.top - slot.anchor) * k;
  return (
    <Animated.View
      style={[
        styles.hanging,
        { left: slot.x * k - width / 2, top: slot.anchor * k, width, transformOrigin: 'top' },
        sway,
      ]}
    >
      <Rope width={width} length={length} bend={side * 9 * k} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        hitSlop={8}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <Ornament kind={kind} memory={memory} k={k} />
        {/* A wooden peg holds paper to the cord. */}
        {kind === 'photo' || kind === 'note' ? (
          <View style={[styles.peg, { top: -9 * k, left: width / 2 - 6 * k }]}>
            <Svg width={12 * k} height={22 * k} viewBox="0 0 12 22">
              <Rect x="1" y="0" width="10" height="22" rx="3" fill="#c89a68" />
              <Path d="M6 3 V19" stroke="#8a5e38" strokeWidth="1.6" />
              <Rect x="0" y="9" width="12" height="3" fill="#9a9aa4" />
            </Svg>
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hanging: { position: 'absolute' },
  pressed: { opacity: 0.8 },
  // Elevation, so the peg stays in front of the card's own.
  peg: { position: 'absolute', elevation: 6 },
});
