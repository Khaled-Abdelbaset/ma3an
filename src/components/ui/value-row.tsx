import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MinTarget, Spacing } from '@/constants/theme';

import { Icon } from './icon';
import { AppText } from './text';

export type ValueRowProps = {
  label: string;
  value: string;
  onPress: () => void;
  /** Set when `children` open under the row; leave out for a row that opens something else. */
  expanded?: boolean;
  children?: ReactNode;
};

/** A form choice as one open line: its name, the current value, and the choices under it on a tap. */
export function ValueRow({ label, value, onPress, expanded, children }: ValueRowProps) {
  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        accessibilityState={expanded === undefined ? undefined : { expanded }}
        onPress={onPress}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <AppText variant="label" color="textSecondary">
          {label}
        </AppText>
        <View style={styles.value}>
          <AppText variant="body" style={styles.text} numberOfLines={2}>
            {value}
          </AppText>
          <Icon name={expanded ? 'chevron-up' : 'chevron-right'} size={20} color="textSecondary" />
        </View>
      </Pressable>
      {expanded ? children : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    minHeight: MinTarget,
  },
  pressed: { opacity: 0.6 },
  value: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, flexShrink: 1 },
  text: { flexShrink: 1 },
});
