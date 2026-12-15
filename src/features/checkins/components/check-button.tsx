import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui';
import { Motion } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { usePop } from '../use-pop';

/**
 * The round check mark of a Check habit. The fill color and the tick fade in together and the
 * circle pops once when it becomes done (not on first render). Visual only: the parent is the
 * button, so the whole row is the tap target.
 */
export function CheckCircle({ done, size = 48 }: { done: boolean; size?: number }) {
  const theme = useTheme();
  const { scale, pop } = usePop(1.18);
  const [fill] = useState(() => new Animated.Value(done ? 1 : 0));
  const first = useRef(true);

  useEffect(() => {
    Animated.timing(fill, {
      toValue: done ? 1 : 0,
      duration: Motion.base,
      useNativeDriver: false,
    }).start();
    if (first.current) first.current = false;
    else if (done) pop();
  }, [done, fill, pop]);

  const backgroundColor = fill.interpolate({
    inputRange: [0, 1],
    outputRange: [theme.surface, theme.success],
  });
  const borderColor = fill.interpolate({
    inputRange: [0, 1],
    outputRange: [theme.border, theme.success],
  });

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Animated.View
        style={[
          styles.circle,
          { width: size, height: size, borderRadius: size / 2, backgroundColor, borderColor },
        ]}
      >
        <Animated.View style={{ opacity: fill }}>
          <View>
            <Icon name="check" size={size * 0.58} color={theme.surface} />
          </View>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
});
