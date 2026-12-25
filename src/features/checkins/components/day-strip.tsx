import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Sizes, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';

import { isDayOpenable, stripMissedCount, type StripDay } from '../space-view';
import { dayState, weekdayOf, type HeroPalette } from '../today-view';

/**
 * The 7-day strip: 36dp circles, a tick for a day done together, a hollow circle for a day that
 * slipped by, a small dot for a day without habits, a ring on today. A past day with habits is a
 * button that opens the read-only missed-days sheet.
 */
export function DayStrip({
  week,
  today,
  palette,
  shaded,
  onOpenDay,
}: {
  week: StripDay[];
  today: string;
  palette: HeroPalette;
  /** A shade behind the strip, for a photo background. */
  shaded: boolean;
  onOpenDay: (day: string) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View style={[styles.strip, shaded && { backgroundColor: palette.overlay }]}>
      {week.map((d) => {
        const weekday = weekdayOf(d.day);
        const state = dayState(d);
        const isToday = d.day === today;
        const openable = isDayOpenable(d, today);
        const dayName = t(`todayUi.day.long.${weekday}` as MessageKey);
        const label = openable
          ? t('spaceR12.dayOpen', { day: dayName })
          : t(`todayUi.dayState.${state}` as MessageKey, { day: dayName });
        const circle = (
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
            {state === 'done' ? <Icon name="check" size={18} color="success" /> : null}
          </View>
        );
        const content = (
          <>
            <AppText
              variant="caption"
              style={{ color: palette.muted, fontSize: 13, lineHeight: 18 }}
            >
              {t(`todayUi.day.short.${weekday}` as MessageKey)}
            </AppText>
            {circle}
            {openable && stripMissedCount(d) > 0 ? (
              <View style={[styles.mark, { backgroundColor: palette.foreground }]} />
            ) : (
              <View style={styles.markSpace} />
            )}
          </>
        );
        return openable ? (
          <Pressable
            key={d.day}
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={() => onOpenDay(d.day)}
            style={styles.cell}
          >
            {content}
          </Pressable>
        ) : (
          <View key={d.day} accessible accessibilityLabel={label} style={styles.cell}>
            {content}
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
    paddingVertical: Spacing.one + 2,
    paddingHorizontal: Spacing.one,
  },
  cell: { flex: 1, alignItems: 'center', gap: Spacing.one, minHeight: 48 },
  dot: {
    width: Sizes.dayCircle,
    height: Sizes.dayCircle,
    borderRadius: Sizes.dayCircle / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  none: { width: 12, height: 12, borderRadius: 6, marginVertical: 12 },
  mark: { width: 4, height: 4, borderRadius: 2 },
  markSpace: { width: 4, height: 4 },
});
