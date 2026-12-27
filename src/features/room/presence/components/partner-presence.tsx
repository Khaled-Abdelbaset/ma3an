import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import type { PartnerState } from '../logic';

const DOT = 8;
const HOP_MS = 280;

/** Three dots that hop one after another; still when the phone asks for less motion. */
function Dots({ color }: { color: string }) {
  const reduced = useReducedMotion();
  const [hops] = useState(() => [0, 1, 2].map(() => new Animated.Value(0)));
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.stagger(
        HOP_MS / 2,
        hops.map((hop) =>
          Animated.sequence([
            Animated.timing(hop, { toValue: -4, duration: HOP_MS, useNativeDriver: true }),
            Animated.timing(hop, { toValue: 0, duration: HOP_MS, useNativeDriver: true }),
          ]),
        ),
      ),
    );
    loop.start();
    return () => {
      loop.stop();
      hops.forEach((hop) => hop.setValue(0));
    };
  }, [hops, reduced]);

  return (
    <View style={styles.dots}>
      {hops.map((hop, index) => (
        <Animated.View
          key={index}
          style={[styles.dot, { backgroundColor: color, transform: [{ translateY: hop }] }]}
        />
      ))}
    </View>
  );
}

/** MA3-11 (SM6): one small line above the text box. Nothing at all when there is nothing to say. */
export function PartnerPresence({ state, name }: { state: PartnerState; name: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  if (!state) return null;
  const text = t(`presence.${state}`, { name });
  return (
    <View accessible accessibilityLiveRegion="polite" accessibilityLabel={text} style={styles.row}>
      {state === 'typing' ? (
        <Dots color={theme.couple} />
      ) : state === 'recording' ? (
        <Icon name="microphone" size={14} color={theme.couple} />
      ) : (
        <View style={[styles.dot, { backgroundColor: theme.couple }]} />
      )}
      <AppText variant="caption" color="textSecondary" numberOfLines={1} style={styles.text}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.one,
  },
  dots: { flexDirection: 'row', alignItems: 'center', gap: Spacing.half },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
  text: { flexShrink: 1 },
});
