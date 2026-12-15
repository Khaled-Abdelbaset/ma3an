import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';

import { IconButton } from './icon-button';

export type StepperProps = {
  /** The middle: usually a big number or an editable number input. */
  children: ReactNode;
  onDecrement: () => void;
  onIncrement: () => void;
  decrementLabel: string;
  incrementLabel: string;
  canDecrement?: boolean;
  canIncrement?: boolean;
};

/** Minus, a value, plus. The value itself is the caller's, so it can be typed into. */
export function Stepper({
  children,
  onDecrement,
  onIncrement,
  decrementLabel,
  incrementLabel,
  canDecrement = true,
  canIncrement = true,
}: StepperProps) {
  return (
    <View style={styles.row}>
      <IconButton
        icon="minus"
        tone="primary"
        accessibilityLabel={decrementLabel}
        onPress={onDecrement}
        disabled={!canDecrement}
      />
      <View style={styles.middle}>{children}</View>
      <IconButton
        icon="plus"
        tone="primary"
        accessibilityLabel={incrementLabel}
        onPress={onIncrement}
        disabled={!canIncrement}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  middle: { flex: 1, alignItems: 'center' },
});
