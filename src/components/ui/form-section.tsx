import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Card } from './card';
import { AppText } from './text';

export type FormSectionProps = {
  title?: string;
  description?: string;
  /** `danger` outlines the card in the error color (leave, remove, delete). */
  tone?: 'default' | 'danger';
  children: ReactNode;
};

/** A titled group of related controls in one card, the building block of settings screens. */
export function FormSection({ title, description, tone = 'default', children }: FormSectionProps) {
  const theme = useTheme();
  const danger = tone === 'danger';
  return (
    <View style={styles.wrap}>
      {title ? (
        <AppText variant="heading" color={danger ? 'error' : 'text'} accessibilityRole="header">
          {title}
        </AppText>
      ) : null}
      {description ? (
        <AppText variant="caption" color="textSecondary">
          {description}
        </AppText>
      ) : null}
      <Card
        variant="elevated"
        style={[styles.card, danger && { borderWidth: 1, borderColor: theme.error }]}
      >
        {children}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.one },
  card: { gap: Spacing.three, marginTop: Spacing.one },
});
