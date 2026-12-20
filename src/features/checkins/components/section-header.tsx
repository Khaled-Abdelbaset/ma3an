import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

/**
 * Section title with its own progress ("2 of 4" of my habits) as a pill (green when complete)
 * and a chevron. Tapping the header folds or opens the section (#40).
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
  const theme = useTheme();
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
      <View
        style={[
          styles.pill,
          { backgroundColor: complete ? theme.successSoft : theme.backgroundElement },
        ]}
      >
        {complete ? <Icon name="check" size={16} color="success" /> : null}
        <AppText variant="label" color={complete ? 'success' : 'textSecondary'}>
          {t('todayUi.sectionProgress', { done: formatNumber(done), total: formatNumber(total) })}
        </AppText>
      </View>
      <Icon name={collapsed ? 'chevron-down' : 'chevron-up'} size={22} color="textSecondary" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 44 },
  title: { flex: 1 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two + 2,
    borderRadius: Radius.pill,
  },
});
