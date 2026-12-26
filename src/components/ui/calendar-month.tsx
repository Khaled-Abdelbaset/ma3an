import { useRef } from 'react';
import { I18nManager, Pressable, StyleSheet, View } from 'react-native';

import { Radius, Sizes, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';
import {
  clampMonth,
  monthCells,
  shiftMonth,
  swipeStep,
  toDay,
  WEEK_DAYS,
  yearsBetween,
  type Month,
} from '@/lib/calendar';
import { NUMBER_LINE_ROW } from '@/lib/rtl';

import { Icon } from './icon';
import { AppText } from './text';
import { Wheel, WheelBand } from './wheel';

export type CalendarMonthProps = {
  selected: string;
  today: string;
  min: string;
  max: string;
  onSelect: (day: string) => void;
  /** The month on the page. */
  shown: Month;
  onShow: (month: Month) => void;
  /** True while the month and year wheels replace the days. */
  jumping: boolean;
  onJumping: (jumping: boolean) => void;
};

/**
 * One month to tap a day on. Arrows or a swipe turn the page; the month's name opens two wheels
 * (month, year), so a day years back is two scrolls away instead of a long page-by-page walk.
 */
export function CalendarMonth({
  selected,
  today,
  min,
  max,
  onSelect,
  shown,
  onShow,
  jumping,
  onJumping,
}: CalendarMonthProps) {
  const { t, formatNumber } = useTranslation();
  const theme = useTheme();
  const touch = useRef({ x: 0, y: 0 });

  // Digit by digit, so a year never gets a thousands separator.
  const digits = (value: number) => [...String(value)].map((d) => formatNumber(Number(d))).join('');
  const monthName = (month: number) => t(`moods.month.${month}` as MessageKey);
  const months = Array.from({ length: 12 }, (_, i) => monthName(i + 1));
  const years = yearsBetween(min, max);
  // The wheels can rest on a month outside the limits; the page never shows one.
  const page = clampMonth(shown, min, max);
  const title = `${monthName(page.month)} ${digits(page.year)}`;

  const turn = (by: number) => onShow(shiftMonth(page, by, min, max));
  const atStart = shiftMonth(page, -1, min, max).month === page.month;
  const atEnd = shiftMonth(page, 1, min, max).month === page.month;

  const arrow = (by: -1 | 1, off: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(by < 0 ? 'picker.prevMonth' : 'picker.nextMonth')}
      accessibilityState={{ disabled: off }}
      disabled={off}
      onPress={() => turn(by)}
      style={[styles.arrow, off && styles.off]}
    >
      <Icon name={by < 0 ? 'chevron-left' : 'chevron-right'} size={28} color="coupleText" />
    </Pressable>
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        {jumping ? <View style={styles.arrow} /> : arrow(-1, atStart)}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${title}. ${t(jumping ? 'picker.showDays' : 'picker.monthYear')}`}
          onPress={() => onJumping(!jumping)}
          style={[styles.title, { backgroundColor: theme.pill }]}
        >
          <AppText variant="heading">{title}</AppText>
          <Icon name={jumping ? 'chevron-up' : 'chevron-down'} size={20} color="coupleText" />
        </Pressable>
        {jumping ? <View style={styles.arrow} /> : arrow(1, atEnd)}
      </View>

      {jumping ? (
        <View style={styles.wheels}>
          <WheelBand />
          <Wheel
            label={t('picker.month')}
            items={months}
            index={shown.month - 1}
            onChange={(i) => onShow({ year: shown.year, month: i + 1 })}
          />
          <Wheel
            label={t('picker.year')}
            items={years.map(digits)}
            index={years.indexOf(shown.year)}
            onChange={(i) => onShow({ year: years[i], month: shown.month })}
          />
        </View>
      ) : (
        <View
          onTouchStart={(e) => {
            touch.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
          }}
          onTouchEnd={(e) => {
            const by = swipeStep(
              e.nativeEvent.pageX - touch.current.x,
              e.nativeEvent.pageY - touch.current.y,
              I18nManager.isRTL,
            );
            if (by) turn(by);
          }}
        >
          <View style={styles.week}>
            {WEEK_DAYS.map((day) => (
              <View key={day} style={styles.cell}>
                <AppText variant="caption" color="textSecondary">
                  {t(`todayUi.day.short.${day}` as MessageKey)}
                </AppText>
              </View>
            ))}
          </View>
          <View style={styles.grid}>
            {monthCells(page).map((date, i) => {
              if (date === null) return <View key={`empty-${i}`} style={styles.cell} />;
              const day = toDay(page.year, page.month, date);
              const off = day < min || day > max;
              const on = day === selected;
              return (
                <Pressable
                  key={day}
                  accessibilityRole="button"
                  accessibilityLabel={`${formatNumber(date)} ${title}`}
                  accessibilityState={{ selected: on, disabled: off }}
                  disabled={off}
                  onPress={() => onSelect(day)}
                  style={styles.cell}
                >
                  <View
                    style={[
                      styles.dot,
                      day === today && { borderColor: theme.couple },
                      on && { backgroundColor: theme.couple, borderColor: theme.couple },
                      off && styles.off,
                    ]}
                  >
                    <AppText color={on ? 'onPrimary' : 'text'}>{formatNumber(date)}</AppText>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}

const DOT = 40;

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  // Previous on the start side in both languages: the row mirrors, and so do the chevrons.
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: {
    width: Sizes.field,
    height: Sizes.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: Sizes.field,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  wheels: { ...NUMBER_LINE_ROW },
  week: { flexDirection: 'row' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: DOT + Spacing.one, alignItems: 'center' },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.3 },
});
