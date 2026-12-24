import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { MinTarget, Radius, Spacing, elevation } from '@/constants/theme';
import { ReactionPicker } from '@/features/reactions/components/reaction-picker';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { spring, useFadeIn, useMotion } from '@/lib/motion';

import { placeReactions } from '../logic';
import type { Spot } from '../use-selection';

/**
 * The emojis, floating by the selected message, on its side of the chat.
 * They pop in; with animations removed they only fade.
 */
export function FloatingReactions({
  spot,
  own,
  mine,
  onPick,
  onMore,
}: {
  spot: Spot;
  /** My own message: the row sits at the end of the line. */
  own: boolean;
  mine: string | null;
  onPick: (emoji: string) => void;
  /** The "+": every reaction there is. */
  onMore: () => void;
}) {
  const theme = useTheme();
  const scheme = useColorScheme();
  const { policy } = useMotion();
  const fade = useFadeIn({ duration: 150 });
  const [scale] = useState(() => new Animated.Value(0.8));
  // A first guess; large text can wrap the row onto two lines.
  const [height, setHeight] = useState(MinTarget + Spacing.two);

  useEffect(() => {
    if (!policy.transforms) {
      scale.setValue(1);
      return;
    }
    Animated.spring(scale, { toValue: 1, ...spring.bouncy, useNativeDriver: true }).start();
  }, [policy.transforms, scale]);

  const top = placeReactions({
    top: spot.top,
    height: spot.height,
    area: spot.area,
    bar: height,
    gap: Spacing.one,
  });
  if (top === null) return null;
  return (
    <View pointerEvents="box-none" style={[styles.line, own && styles.own, { top }]}>
      <Animated.View
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        // A tap between two emojis is not a tap on empty space.
        onStartShouldSetResponder={() => true}
        style={[
          styles.pill,
          { backgroundColor: theme.pill, borderColor: theme.border },
          elevation('mid', scheme === 'dark'),
          { opacity: fade.opacity, transform: [{ scale }] },
        ]}
      >
        <ReactionPicker mine={mine} onPick={onPick} onMore={onMore} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { position: 'absolute', start: Spacing.one, end: Spacing.one, alignItems: 'flex-start' },
  own: { alignItems: 'flex-end' },
  pill: { maxWidth: '100%', borderWidth: 1, borderRadius: Radius.pill, padding: Spacing.half },
});
