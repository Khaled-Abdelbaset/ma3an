import { StyleSheet, View } from 'react-native';

import { Radius, Sizes, Spacing } from '@/constants/theme';

import { Skeleton } from './skeleton';

/** A habit row while loading: same 60dp height as the real row. */
export function HabitRowSkeleton() {
  return (
    <View style={[styles.row, { height: Sizes.habitRow, borderRadius: Radius.row }]}>
      <Skeleton width={Sizes.habitCheck} height={Sizes.habitCheck} radius={Sizes.habitCheck / 2} />
      <Skeleton height={14} style={styles.grow} />
      <Skeleton width={Sizes.partnerAvatar} height={Sizes.partnerAvatar} radius={14} />
    </View>
  );
}

/** A group or personal space row on the home screen (56dp or 48dp, as the real one). */
export function SpaceRowSkeleton({ compact = false }: { compact?: boolean }) {
  const height = compact ? Sizes.personalRow : Sizes.spaceRow;
  return (
    <View style={[styles.row, { height }]}>
      <Skeleton width={compact ? 28 : 40} height={compact ? 28 : 40} radius={20} />
      <Skeleton height={14} style={styles.grow} />
      <Skeleton width={36} height={14} />
    </View>
  );
}

/** The couple tile on the home screen (72dp). */
export function CoupleTileSkeleton() {
  return (
    <View style={[styles.row, { height: Sizes.coupleTile, paddingHorizontal: Spacing.snug }]}>
      <Skeleton width={56} height={40} radius={20} />
      <View style={[styles.grow, styles.lines]}>
        <Skeleton height={14} width="50%" />
        <Skeleton height={12} width="75%" />
      </View>
    </View>
  );
}

/** `count` placeholders in a column with the standard row gap. */
export function SkeletonList({
  count = 3,
  children,
}: {
  count?: number;
  children: () => React.ReactNode;
}) {
  return (
    <View
      style={styles.list}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {Array.from({ length: count }, (_, i) => (
        <View key={i}>{children()}</View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.snug },
  grow: { flex: 1 },
  lines: { gap: Spacing.two },
  list: { gap: Sizes.rowGap },
});
