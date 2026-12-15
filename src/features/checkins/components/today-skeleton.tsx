import { StyleSheet, View } from 'react-native';

import { Card, Skeleton } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

/** Placeholder shaped like the Today screen (hero, a section, three cards) while it loads. */
export function TodaySkeleton() {
  const { t } = useTranslation();
  return (
    <View accessible accessibilityLabel={t('todayUi.loading')} style={styles.wrap}>
      <Skeleton height={236} radius={Radius.xl} />
      <View style={styles.section}>
        <Skeleton width={120} height={22} />
        {[0, 1, 2].map((i) => (
          <Card key={i} variant="elevated" style={styles.card}>
            <Skeleton width={44} height={44} radius={22} />
            <Skeleton width="55%" height={20} />
          </Card>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.four },
  section: { gap: Spacing.two },
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 80 },
});
