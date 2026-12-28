/**
 * MA3-322: soft fireworks. Each burst is one value on the native driver moving all its sparks,
 * so the JS thread is idle. None at all with less motion.
 */
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { useAmbient, useWarm } from '@/components/ui';

import { burst } from '../midnight';

const SPARKS = burst(18, 90);
const BURSTS = [
  { left: '24%', top: '20%', delay: 0, tone: 'goldGlow' },
  { left: '72%', top: '14%', delay: 900, tone: 'roseGlow' },
  { left: '52%', top: '34%', delay: 1800, tone: 'paper' },
] as const;

function Burst({
  left,
  top,
  delay,
  color,
}: {
  left: `${number}%`;
  top: `${number}%`;
  delay: number;
  color: string;
}) {
  const [time] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(time, {
          toValue: 1,
          duration: 1800,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.delay(2400 - delay),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [delay, time]);

  const to = (value: number) => time.interpolate({ inputRange: [0, 1], outputRange: [0, value] });

  return (
    <Animated.View
      style={[
        styles.burst,
        {
          left,
          top,
          opacity: time.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 0.8, 0] }),
        },
      ]}
    >
      {SPARKS.map((spark, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            width: spark.size,
            height: spark.size,
            borderRadius: spark.size / 2,
            backgroundColor: color,
            transform: [{ translateX: to(spark.dx) }, { translateY: to(spark.dy) }],
          }}
        />
      ))}
    </Animated.View>
  );
}

export function Fireworks() {
  const warm = useWarm();
  const moving = useAmbient();
  if (!moving) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      {BURSTS.map(({ tone, ...place }) => (
        <Burst key={tone} {...place} color={warm[tone]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ burst: { position: 'absolute', width: 1, height: 1 } });
