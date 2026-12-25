import { useEffect, useState, type ReactNode } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';

import { easingFor, motion, useFadeIn, useMotion } from '@/lib/motion';

/**
 * Fades its children in (and lifts them by `rise`). Give it a `key` of what it shows, so new
 * content eases in instead of replacing the old in one frame.
 */
export function Appear({
  children,
  style,
  rise = 0,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  rise?: number;
}) {
  const fade = useFadeIn({ duration: motion.fast, rise });
  return <Animated.View style={[style, fade]}>{children}</Animated.View>;
}

/**
 * Grows from `from` to its content's height when it mounts, so what is above it is pushed up
 * smoothly. Afterwards it has no height of its own. At once when animations are removed.
 */
export function GrowIn({ from, children }: { from: number; children: ReactNode }) {
  const { policy } = useMotion();
  const [height] = useState(() => new Animated.Value(from));
  const [full, setFull] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (done || full === 0) return;
    const animation = Animated.timing(height, {
      toValue: full,
      duration: policy.transforms ? motion.fast : 0,
      easing: easingFor('standard'),
      useNativeDriver: false,
    });
    animation.start(({ finished }) => finished && setDone(true));
    return () => animation.stop();
  }, [done, full, height, policy.transforms]);

  return (
    <Animated.View style={done ? null : { height, overflow: 'hidden' }}>
      <Animated.View onLayout={(e) => setFull(e.nativeEvent.layout.height)}>
        {children}
      </Animated.View>
    </Animated.View>
  );
}
