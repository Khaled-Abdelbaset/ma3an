import { useEffect, useState, type ReactNode } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { Motion } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

import { foldSize } from '../fold-size';

/**
 * Slides its content shut and open. At once when the phone asks for less motion. With `sideways`
 * the width closes too, so what holds it can shrink to a small button; that content must keep
 * one width.
 */
export function Fold({
  open,
  sideways = false,
  children,
}: {
  open: boolean;
  sideways?: boolean;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const [shown] = useState(() => new Animated.Value(open ? 1 : 0));
  const [height, setHeight] = useState(0);
  const [width, setWidth] = useState(0);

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
        sideways &&
          width > 0 && {
            width: shown.interpolate({ inputRange: [0, 1], outputRange: [0, width] }),
          },
      ]}
    >
      <View
        onLayout={(e) => {
          const measured = e.nativeEvent.layout.height;
          setHeight((last) => foldSize(last, measured));
          // The first width is the natural one. It is then held, so closing cannot squeeze it.
          if (width === 0) setWidth(e.nativeEvent.layout.width);
        }}
        style={[styles.content, sideways && width > 0 && { width }]}
      >
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden', alignItems: 'center' },
  content: { alignItems: 'center' },
});
