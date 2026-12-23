import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { NUMBER_LINE_ROW } from '@/lib/rtl';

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
  /**
   * `horizontal` (default): minus, value, plus as a number line, minus on the left and plus on
   * the right in Arabic and English alike. `vertical`: plus above the value and minus below, for
   * columns that sit side by side (hour : minute).
   */
  orientation?: 'horizontal' | 'vertical';
};

/**
 * Minus, a value, plus. The value itself is the caller's, so it can be typed into. The row does
 * not mirror in right-to-left (docs/DESIGN.md section 9): numbers grow to the right on every
 * phone, and in Arabic the more used plus lands under the right thumb.
 */
export function Stepper({
  children,
  onDecrement,
  onIncrement,
  decrementLabel,
  incrementLabel,
  canDecrement = true,
  canIncrement = true,
  orientation = 'horizontal',
}: StepperProps) {
  const vertical = orientation === 'vertical';
  const minus = (
    <IconButton
      icon="minus"
      tone="primary"
      accessibilityLabel={decrementLabel}
      onPress={onDecrement}
      disabled={!canDecrement}
    />
  );
  const plus = (
    <IconButton
      icon="plus"
      tone="primary"
      accessibilityLabel={incrementLabel}
      onPress={onIncrement}
      disabled={!canIncrement}
    />
  );
  if (vertical) {
    return (
      <View style={styles.column}>
        {plus}
        {children}
        {minus}
      </View>
    );
  }
  return (
    <View style={[styles.row, NUMBER_LINE_ROW]}>
      {minus}
      <View style={styles.middle}>{children}</View>
      {plus}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', gap: Spacing.two },
  middle: { flex: 1, alignItems: 'center' },
  column: { alignItems: 'center', gap: Spacing.one },
});
