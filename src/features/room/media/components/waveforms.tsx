import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, I18nManager, StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { useMotion } from '@/lib/motion';

import { toBars } from '../logic';
import { TICK_MS } from '../voice-note';
import { BAR_PITCH, BAR_WIDTH, barHeight, barsFor, liveBars, WAVE_HEIGHT } from '../waveform';

/** The `left` of a view: React Native swaps the two names in right-to-left. */
const physicalLeft = (x: number) => (I18nManager.isRTL ? { right: x } : { left: x });

const Bar = memo(function Bar({ x, level, color }: { x: number; level: number; color: string }) {
  const height = barHeight(level);
  return (
    <View
      style={[
        styles.bar,
        physicalLeft(x),
        { height, top: (WAVE_HEIGHT - height) / 2, backgroundColor: color },
      ]}
    />
  );
});

function useWidth() {
  const [width, setWidth] = useState(0);
  return [
    width,
    (e: { nativeEvent: { layout: { width: number } } }) => setWidth(e.nativeEvent.layout.width),
  ] as const;
}

/**
 * The voice as it is recorded: thin bars over the whole width, the newest at the right. The strip
 * slides on the native side from one reading to the next, so it flows instead of stepping.
 */
export function LiveWave({ levels }: { levels: number[] }) {
  const theme = useTheme();
  const { policy } = useMotion();
  const [width, measure] = useWidth();
  const slots = width > 0 ? barsFor(width) + 1 : 0;
  const count = levels.length;
  const end = width - (count + slots) * BAR_PITCH;
  const [offset] = useState(() => new Animated.Value(0));
  /** The width the strip was last placed for: a new one is jumped to, not slid to. */
  const placed = useRef(0);

  useEffect(() => {
    if (placed.current !== width || !policy.transforms) {
      placed.current = width;
      offset.setValue(end);
      return;
    }
    Animated.timing(offset, {
      toValue: end,
      // A little longer than the reading, so it is still moving when the next one comes.
      duration: TICK_MS * 1.2,
      easing: Easing.linear,
      useNativeDriver: true,
    }).start();
  }, [end, width, offset, policy.transforms]);

  return (
    <View
      style={styles.track}
      onLayout={measure}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        style={[
          styles.strip,
          physicalLeft(0),
          { width: (count + slots) * BAR_PITCH, transform: [{ translateX: offset }] },
        ]}
      >
        {liveBars(levels, slots).map(({ index, level }) => (
          <Bar
            key={index}
            x={(index + slots) * BAR_PITCH}
            level={level}
            color={theme.textSecondary}
          />
        ))}
      </Animated.View>
    </View>
  );
}

/** The whole recording squeezed into the width, with a dot where the listening is. */
export function ListenWave({ levels, played }: { levels: number[]; played: number }) {
  const theme = useTheme();
  const { policy } = useMotion();
  const [width, measure] = useWidth();
  const bars = levels.length > 0 ? toBars(levels, barsFor(width)) : [];
  const share = Math.min(1, Math.max(0, played));
  const to = share * Math.max(0, width - DOT);
  const [offset] = useState(() => new Animated.Value(0));

  useEffect(() => {
    // Back to the start at once; forward smoothly.
    if (share === 0 || !policy.transforms) return offset.setValue(to);
    Animated.timing(offset, {
      toValue: to,
      duration: TICK_MS,
      easing: Easing.linear,
      useNativeDriver: true,
    }).start();
  }, [to, share, offset, policy.transforms]);

  return (
    <View
      style={styles.track}
      onLayout={measure}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {bars.map((level, index) => (
        <Bar
          key={index}
          x={index * BAR_PITCH}
          level={level}
          color={index / bars.length < share ? theme.couple : theme.textSecondary}
        />
      ))}
      <Animated.View
        style={[
          styles.dot,
          physicalLeft(0),
          { backgroundColor: theme.couple, transform: [{ translateX: offset }] },
        ]}
      />
    </View>
  );
}

const DOT = 12;

const styles = StyleSheet.create({
  track: { flex: 1, height: WAVE_HEIGHT, overflow: 'hidden' },
  strip: { position: 'absolute', top: 0, height: WAVE_HEIGHT },
  bar: { position: 'absolute', width: BAR_WIDTH, borderRadius: BAR_WIDTH / 2 },
  dot: {
    position: 'absolute',
    top: (WAVE_HEIGHT - DOT) / 2,
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
  },
});
