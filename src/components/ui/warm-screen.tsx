import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { WarmColors } from '@/constants/theme';
import { GradientFill } from '@/lib/gradient-fill';

import { FloatingHearts } from './floating-hearts';
import { Glow } from './glow';
import { SoftContext, WarmContext } from './soft';
import { useWarm } from './warm';

/** The evening sky behind a screen: the gradient, a gold and a rose glow, a few faint hearts. */
export function WarmBackground({ night = false }: { night?: boolean }) {
  const themed = useWarm();
  // `night` keeps the plum evening in the light theme too.
  const warm = night ? WarmColors.dark : themed;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]}>
      <GradientFill colors={[warm.backgroundTop, warm.backgroundBottom]} />
      <Glow color={warm.goldGlow} opacity={warm.glowOpacity} style={styles.gold} />
      <Glow color={warm.roseGlow} opacity={warm.glowOpacity} style={styles.rose} />
      <FloatingHearts />
    </View>
  );
}

/**
 * A screen in the warm look: the background stays put while what is on top scrolls or makes room
 * for the keyboard. Give a `KeyboardScreen` inside it `style={{ backgroundColor: 'transparent' }}`.
 * Controls inside take the Room's soft shapes.
 */
export function WarmScreen({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const warm = useWarm();
  return (
    <SoftContext.Provider value="rose">
      <WarmContext.Provider value>
        <View style={[styles.flex, { backgroundColor: warm.backgroundBottom }]}>
          <WarmBackground />
          <View style={[styles.flex, style]}>{children}</View>
        </View>
      </WarmContext.Provider>
    </SoftContext.Provider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  clip: { overflow: 'hidden' },
  gold: { width: '120%', height: '55%', top: '-18%', left: '-45%' },
  rose: { width: '130%', height: '60%', bottom: '-20%', right: '-50%' },
});
