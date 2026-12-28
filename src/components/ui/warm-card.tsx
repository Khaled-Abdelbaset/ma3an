import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type AccessibilityRole,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Spacing } from '@/constants/theme';

import { Glow } from './glow';
import { Icon, type IconName } from './icon';
import { SOFT_RADIUS } from './soft';
import { AppText } from './text';
import { useWarm } from './warm';

const DISC = 48;

/** A round icon with a soft light around it. */
export function GlowIcon({ icon }: { icon: IconName }) {
  const warm = useWarm();
  return (
    <View style={styles.iconBox}>
      <Glow color={warm.goldGlow} opacity={0.55} style={styles.halo} />
      <View style={[styles.disc, { backgroundColor: warm.iconDisc }]}>
        <Icon name={icon} size={24} color={warm.accent} />
      </View>
    </View>
  );
}

export type WarmCardProps = {
  children: ReactNode;
  selected?: boolean;
  /** The rose fill without being a choice. */
  tint?: boolean;
  /** Makes the whole card tappable. Then give it a label for screen readers. */
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityRole?: AccessibilityRole;
  style?: StyleProp<ViewStyle>;
};

/** A see-through card with no border and no shadow. */
export function WarmCard({
  children,
  selected,
  tint,
  onPress,
  accessibilityLabel,
  accessibilityRole = 'button',
  style,
}: WarmCardProps) {
  const warm = useWarm();
  const look = [styles.card, { backgroundColor: selected || tint ? warm.cardSelected : warm.card }];

  if (!onPress) return <View style={[look, style]}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={selected === undefined ? undefined : { selected }}
      style={({ pressed }) => [look, pressed && styles.pressed, style]}
    >
      {children}
    </Pressable>
  );
}

export type OptionRowProps = {
  icon: IconName;
  title: string;
  detail?: string;
  /** Given for one answer among several (a radio); left out for a row that only opens something. */
  selected?: boolean;
  onPress: () => void;
  /** Overrides the spoken label; defaults to the title and its line. */
  accessibilityLabel?: string;
};

/** One big answer: the glowing icon, what it is, and a line about it. */
export function OptionRow({
  icon,
  title,
  detail,
  selected,
  onPress,
  accessibilityLabel,
}: OptionRowProps) {
  const warm = useWarm();
  return (
    <WarmCard
      selected={selected}
      onPress={onPress}
      accessibilityRole={selected === undefined ? 'button' : 'radio'}
      accessibilityLabel={accessibilityLabel ?? (detail ? `${title}، ${detail}` : title)}
      style={styles.row}
    >
      <GlowIcon icon={icon} />
      <View style={styles.text}>
        <AppText variant="bodyStrong">{title}</AppText>
        {detail ? (
          <AppText variant="caption" color="textSecondary">
            {detail}
          </AppText>
        ) : null}
      </View>
      {selected ? <Icon name="check-circle" size={22} color={warm.accent} /> : null}
    </WarmCard>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: SOFT_RADIUS, padding: Spacing.three },
  pressed: { opacity: 0.8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.snug,
  },
  text: { flex: 1 },
  iconBox: { width: DISC, height: DISC, alignItems: 'center', justifyContent: 'center' },
  halo: { width: DISC * 1.7, height: DISC * 1.7, top: -DISC * 0.35, left: -DISC * 0.35 },
  disc: {
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
