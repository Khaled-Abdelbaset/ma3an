import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

/**
 * Section title with its own progress ("2 of 4" of my habits), green when complete, and a
 * chevron only while folded. Tapping the header folds or opens the section (#40).
 */
export function SectionHeader({
  title,
  done,
  total,
  collapsed,
  onToggle,
}: {
  title: string;
  done: number;
  total: number;
  collapsed: boolean;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  const complete = total > 0 && done === total;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: !collapsed }}
      accessibilityLabel={`${t(collapsed ? 'spaceSheet.sectionOpen' : 'spaceSheet.sectionClose', { title })}. ${t('todayUi.sectionProgressLabel', { title, done: formatNumber(done), total: formatNumber(total) })}`}
      onPress={onToggle}
      style={styles.row}
    >
      <AppText variant="heading" style={styles.title} numberOfLines={1}>
        {title}
      </AppText>
      <View style={styles.tally}>
        {complete ? <Icon name="check" size={16} color="success" /> : null}
        <AppText variant="label" color={complete ? 'success' : 'textSecondary'}>
          {t('todayUi.sectionProgress', { done: formatNumber(done), total: formatNumber(total) })}
        </AppText>
      </View>
      {collapsed ? <Icon name="chevron-down" size={22} color="textSecondary" /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 44 },
  title: { flex: 1 },
  tally: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
});
