import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useMotion } from '@/lib/motion';

import { dayLabel } from '../day-label';

/** How long the date stays after the chat comes to rest. */
const LINGER_MS = 1200;
const APPEAR_MS = 150;
const FADE_MS = 300;

export type FloatingDayHandle = {
  /** The day now at the top of the screen. */
  see: (day: string | null) => void;
  /** A finger started scrolling: show the date. */
  scrolling: () => void;
  /** The chat is still sliding: keep the date if it is shown. */
  sliding: () => void;
  /** The scroll ended: fade the date after a moment. */
  rest: () => void;
};

/**
 * MA3-322: the small date at the top of the chat while it is scrolled. It holds its own state, so
 * a scroll does not redraw the whole chat.
 */
export function FloatingDay({ ref }: { ref: Ref<FloatingDayHandle> }) {
  const theme = useTheme();
  const { duration } = useMotion();
  const [day, setDay] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const [opacity] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const ms = duration(shown ? APPEAR_MS : FADE_MS);

  useImperativeHandle(
    ref,
    () => ({
      see: setDay,
      scrolling: () => {
        clearTimeout(timer.current);
        setShown(true);
      },
      sliding: () => clearTimeout(timer.current),
      rest: () => {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setShown(false), LINGER_MS);
      },
    }),
    [],
  );
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    const animation = Animated.timing(opacity, {
      toValue: shown ? 1 : 0,
      duration: ms,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [shown, ms, opacity]);

  if (!day) return null;
  return (
    // Only for the eyes: a screen reader reads the separators in the chat itself.
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={styles.place}
    >
      <Animated.View
        style={[styles.pill, { backgroundColor: theme.pill, borderColor: theme.border, opacity }]}
      >
        <AppText variant="caption" color="textSecondary">
          {dayLabel(day)}
        </AppText>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', top: Spacing.two, start: 0, end: 0, alignItems: 'center' },
  pill: {
    paddingHorizontal: Spacing.snug,
    paddingVertical: Spacing.half,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
