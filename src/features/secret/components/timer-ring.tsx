import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { AppText } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';
import { useMotion } from '@/lib/motion';

const SIZE = 56;
const RADIUS = 24;
const LENGTH = 2 * Math.PI * RADIUS;
const Arc = Animated.createAnimatedComponent(Circle);

/** MA3-11 (MO6): the time left, as a draining ring around a number. Calls `onEnd` once. */
export function TimerRing({ ms, onEnd }: { ms: number; onEnd: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { reduced } = useMotion();
  const [progress] = useState(() => new Animated.Value(0));
  const [left, setLeft] = useState(() => Math.ceil(ms / 1000));

  useEffect(() => {
    const endsAt = Date.now() + ms;
    const tick = setInterval(
      () => setLeft(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))),
      250,
    );
    const end = setTimeout(onEnd, ms);
    // Under "remove animations" the number counts down and the ring stays full.
    const drain = reduced
      ? null
      : Animated.timing(progress, {
          toValue: 1,
          duration: ms,
          easing: Easing.linear,
          useNativeDriver: false,
        });
    drain?.start();
    return () => {
      clearInterval(tick);
      clearTimeout(end);
      drain?.stop();
    };
  }, [ms, onEnd, reduced, progress]);

  return (
    <View
      accessible
      accessibilityRole="timer"
      accessibilityLabel={t('secret.goneIn', { n: formatNumber(left) })}
      style={styles.box}
    >
      <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          stroke={theme.border}
          strokeWidth="4"
          fill="none"
        />
        <Arc
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          stroke={theme.couple}
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${LENGTH} ${LENGTH}`}
          strokeDashoffset={progress.interpolate({ inputRange: [0, 1], outputRange: [0, LENGTH] })}
          rotation="-90"
          origin={`${SIZE / 2}, ${SIZE / 2}`}
        />
      </Svg>
      <AppText variant="heading">{formatNumber(left)}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
});
