import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import type { Described } from '../describe';

/** The small status chip on a couple's row of the home. The row speaks it, so it is silent. */
export function StatusBadge({ status }: { status: Described }) {
  const theme = useTheme();
  return (
    <View style={[styles.badge, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <AppText variant="caption">{status.emoji}</AppText>
      <AppText variant="caption" numberOfLines={1} style={styles.label}>
        {status.label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.half,
    maxWidth: 120,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  label: { flexShrink: 1 },
});
