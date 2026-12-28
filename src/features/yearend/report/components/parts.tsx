import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Entrance, useWarm } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';

/** The heading of a scene: what it is, and whose. */
export function Heading({ title, detail }: { title: string; detail?: string }) {
  const warm = useWarm();
  return (
    <Entrance style={styles.heading}>
      {detail ? (
        <AppText variant="label" style={[styles.center, { color: warm.accent }]}>
          {detail}
        </AppText>
      ) : null}
      <AppText variant="title" accessibilityRole="header" style={styles.center}>
        {title}
      </AppText>
    </Entrance>
  );
}

/** A slightly tilted piece of cream paper, for words and pictures kept. */
export function Paper({ tilt = -1.2, children }: { tilt?: number; children: ReactNode }) {
  const warm = useWarm();
  return (
    <View
      style={[styles.paper, { backgroundColor: warm.paper, transform: [{ rotate: `${tilt}deg` }] }]}
    >
      {children}
    </View>
  );
}

/** Text written on the paper. */
export function Ink({ children, muted = false }: { children: ReactNode; muted?: boolean }) {
  const warm = useWarm();
  return (
    <AppText
      variant={muted ? 'caption' : 'heading'}
      style={[styles.center, { color: muted ? warm.inkMuted : warm.ink }]}
    >
      {children}
    </AppText>
  );
}

const styles = StyleSheet.create({
  heading: { alignItems: 'center', gap: Spacing.one },
  center: { textAlign: 'center' },
  paper: {
    alignSelf: 'stretch',
    borderRadius: Radius.md,
    padding: Spacing.four,
    gap: Spacing.two,
    elevation: 4,
  },
});
