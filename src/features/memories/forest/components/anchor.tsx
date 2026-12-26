import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { project, viewOf, type Rig, type Size } from '../camera';
import type { Vec } from '../model';

const WIDTH = 120;

/** Keeps its child over a point of the world as the eye moves: real text, and really pressable. */
export function Anchor({
  rig,
  size,
  at,
  children,
}: {
  rig: SharedValue<Rig>;
  size: Size;
  at: Vec;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const point = project(viewOf(rig.get(), size), at);
    if (!point) return { opacity: 0, transform: [{ translateX: -1000 }, { translateY: -1000 }] };
    return {
      // What is on the far side of the tree is fainter.
      opacity: Math.max(0.45, Math.min(1, 1.6 - point.depth / 28)),
      transform: [{ translateX: point.x - WIDTH / 2 }, { translateY: point.y - 16 }],
    };
  });
  return (
    <Animated.View pointerEvents="box-none" style={[styles.anchor, style]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // `left: 0` with a translation: the world does not mirror in Arabic.
  anchor: { position: 'absolute', left: 0, top: 0, width: WIDTH, alignItems: 'center' },
});
