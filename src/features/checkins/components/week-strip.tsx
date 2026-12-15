import { StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';

import { dayState, weekdayOf, type HeroPalette } from '../today-view';

export type WeekDay = { day: string; allDone: boolean; counted: number };

/** The last 7 days as dots: all done (check), not finished (hollow), or no habits (small dot). */
export function WeekStrip({
  week,
  today,
  palette,
}: {
  week: WeekDay[];
  today: string;
  palette: HeroPalette;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={t('todayUi.weekLabel')}
      style={[styles.strip, { backgroundColor: palette.overlay }]}
    >
      {week.map((d) => {
        const weekday = weekdayOf(d.day);
        const state = dayState(d);
        const isToday = d.day === today;
        return (
          <View
            key={d.day}
            accessible
            accessibilityLabel={t(`todayUi.dayState.${state}` as MessageKey, {
              day: t(`todayUi.day.long.${weekday}` as MessageKey),
            })}
            style={styles.cell}
          >
            <AppText
              variant="caption"
              style={{ color: palette.muted, fontSize: 12, lineHeight: 18 }}
            >
              {t(`todayUi.day.short.${weekday}` as MessageKey)}
            </AppText>
            <View
              style={[
                styles.dot,
                state === 'done' && { backgroundColor: theme.surface },
                state === 'missed' && { borderWidth: 2, borderColor: palette.muted },
                state === 'none' && styles.none,
                state === 'none' && { backgroundColor: palette.overlay },
                isToday && { borderWidth: 2, borderColor: palette.foreground },
              ]}
            >
              {state === 'done' ? <Icon name="check" size={16} color="success" /> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    borderRadius: 16,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.one,
  },
  cell: { flex: 1, alignItems: 'center', gap: Spacing.one },
  dot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  none: { width: 12, height: 12, borderRadius: 6, marginVertical: 7 },
});
