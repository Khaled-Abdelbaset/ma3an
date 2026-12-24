import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon, IconButton } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { ICON_NAME, headline } from '../format';
import type { DateView } from '../logic';

/** CP3: the banner of a day that is today, themed by its icon (rings, cake...). */
export function DayBanner({
  view,
  onPress,
  onDismiss,
}: {
  view: DateView;
  onPress: () => void;
  onDismiss?: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const line =
    view.date.kind === 'together'
      ? headline(view)
      : view.date.kind === 'anniversary' && view.years > 0
        ? `${t('dates.anniversaryToday')} · ${t('dates.years', { count: view.years })}`
        : t('dates.countdownToday');

  return (
    <View style={[styles.card, { backgroundColor: theme.coupleSoft, borderColor: theme.couple }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${view.date.title}. ${line}`}
        onPress={onPress}
        style={styles.main}
      >
        <Icon name={ICON_NAME[view.date.icon]} size={40} color="coupleText" />
        <View style={styles.text}>
          <AppText variant="heading" numberOfLines={2}>
            {view.date.title}
          </AppText>
          <AppText variant="bodyStrong" color="coupleText">
            {line}
          </AppText>
        </View>
      </Pressable>
      {onDismiss ? (
        <IconButton icon="close" accessibilityLabel={t('common.close')} onPress={onDismiss} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.snug,
  },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.snug, minHeight: 56 },
  text: { flex: 1, gap: Spacing.one },
});
