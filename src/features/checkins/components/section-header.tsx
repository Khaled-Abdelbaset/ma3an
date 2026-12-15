import { StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

/** Section title with its own progress ("2 of 4" of my habits) as a pill; green when complete. */
export function SectionHeader({
  title,
  done,
  total,
}: {
  title: string;
  done: number;
  total: number;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const complete = total > 0 && done === total;
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={t('todayUi.sectionProgressLabel', { title, done, total })}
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
          {t('todayUi.sectionProgress', { done, total })}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 36 },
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
