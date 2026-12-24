import { useEffect, useState, type ReactNode } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { Motion } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

/** Slides its content shut and open. At once when the phone asks for less motion. */
export function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  const reduced = useReducedMotion();
  const [shown] = useState(() => new Animated.Value(open ? 1 : 0));
  const [height, setHeight] = useState(0);

  useEffect(() => {
    Animated.timing(shown, {
      toValue: open ? 1 : 0,
      duration: reduced ? 0 : Motion.base,
      // Height cannot be animated natively; these are a few small views.
      useNativeDriver: false,
    }).start();
  }, [open, reduced, shown]);

  return (
    <Animated.View
      pointerEvents={open ? 'auto' : 'none'}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      style={[
        styles.clip,
        height > 0 && {
          height: shown.interpolate({ inputRange: [0, 1], outputRange: [0, height] }),
          opacity: shown,
        },
      ]}
    >
      <View onLayout={(e) => setHeight(e.nativeEvent.layout.height)} style={styles.content}>
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  content: { alignItems: 'center' },
});
