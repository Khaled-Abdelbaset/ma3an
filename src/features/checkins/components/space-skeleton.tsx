import { StyleSheet, View } from 'react-native';

import { HabitRowSkeleton, Skeleton, SkeletonList } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

/** The top area of the space screen while it loads: faces, name, chips and the 7-day strip. */
export function SpaceTopSkeleton() {
  return (
    <View style={styles.top}>
      <Skeleton width={96} height={56} radius={28} />
      <Skeleton width={160} height={28} />
      <Skeleton width={120} height={28} radius={14} />
      <Skeleton height={86} radius={16} />
    </View>
  );
}

/** The content sheet while it loads: one section title and four habit rows (60dp, as real). */
export function SpaceListSkeleton() {
  const { t } = useTranslation();
  return (
    <View accessible accessibilityLabel={t('todayUi.loading')} style={styles.list}>
      <Skeleton width={120} height={18} />
      <SkeletonList count={4}>{() => <HabitRowSkeleton />}</SkeletonList>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { gap: Spacing.two + 2, alignItems: 'center' },
  list: { gap: Spacing.two },
});
