import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon, useWarm } from '@/components/ui';
import { Radius, Spacing, type ThemeColors } from '@/constants/theme';
import { formatReminderTime, parseRemindAt } from '@/features/reminders/time';
import { useTheme } from '@/hooks/use-theme';
import { useTimeFormat } from '@/hooks/use-time-format';
import { useTranslation, type MessageKey } from '@/i18n';

import { ICON_NAME, headline, longDay, todayLine } from '../format';
import { listDates, startsIn, type DateIcon, type DateView, type SpecialDate } from '../logic';

/** Each icon keeps its own colour, so a date is found by it at a glance. */
const TINT: Record<DateIcon, [keyof ThemeColors, keyof ThemeColors]> = {
  heart: ['coupleSoft', 'coupleText'],
  ring: ['groupSoft', 'group'],
  cake: ['streakSoft', 'streak'],
  plane: ['personalSoft', 'personal'],
  star: ['primarySoft', 'primaryText'],
};

/** Now, moving on while a list is on screen, for "in 4 hours". */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 20_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** "7:00 PM", or "All day". */
function useTimeText(): (time: string | null) => string {
  const { clock } = useTimeFormat();
  const { t } = useTranslation();
  return (time) => {
    const parsed = parseRemindAt(time);
    return parsed ? formatReminderTime(parsed, clock) : t('ourDates.allDay');
  };
}

export function IconCircle({ icon, size }: { icon: DateIcon; size: number }) {
  const theme = useTheme();
  const [fill, ink] = TINT[icon];
  return (
    <View style={[styles.circle, { width: size, height: size, backgroundColor: theme[fill] }]}>
      <Icon name={ICON_NAME[icon]} size={size / 2} color={ink} />
    </View>
  );
}

/** A date that is today: a large card of its own. */
function TodayCard({ view, now, onPress }: { view: DateView; now: Date; onPress: () => void }) {
  const theme = useTheme();
  const warm = useWarm();
  const { t } = useTranslation();
  const timeText = useTimeText();
  const { title, time, icon } = view.date;
  const soon = time ? startsIn(time, now) : null;
  const countdown = !soon
    ? null
    : soon.unit === 'now'
      ? t('ourDates.now')
      : t(soon.unit === 'hours' ? 'ourDates.inHours' : 'ourDates.inMinutes', {
          count: soon.count,
        });
  // A countdown's own line only repeats that it is today.
  const line = view.date.kind === 'countdown' ? null : todayLine(view);
  const when = `${longDay(view.next ?? view.date.date)} · ${timeText(time)}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('dates.editA11y', {
        title,
        detail: [t('ourDates.today'), line, when, countdown].filter(Boolean).join('. '),
      })}
      onPress={onPress}
      style={({ pressed }) => [
        styles.today,
        { backgroundColor: warm.cardSelected },
        pressed && styles.pressed,
      ]}
    >
      <AppText variant="label" color="coupleText">
        {t('ourDates.today')}
      </AppText>
      <IconCircle icon={icon} size={72} />
      <AppText variant="title" style={styles.centered}>
        {title}
      </AppText>
      {line ? (
        <AppText variant="bodyStrong" color="coupleText" style={styles.centered}>
          {line}
        </AppText>
      ) : null}
      <AppText color="textSecondary" style={styles.centered}>
        {when}
      </AppText>
      {countdown ? (
        <View style={[styles.badge, { backgroundColor: theme.surface }]}>
          <AppText variant="label" color="coupleText">
            {countdown}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

/** A ticket: its day on the stub, then what it is and how far off. */
function Ticket({ view, today, onPress }: { view: DateView; today: string; onPress: () => void }) {
  const theme = useTheme();
  const warm = useWarm();
  const { t, formatNumber } = useTranslation();
  const timeText = useTimeText();
  const { title, time, icon, kind, date } = view.date;
  const day = view.next ?? date;
  const [year, month, dayOfMonth] = day.split('-').map(Number);
  const otherYear = year !== Number(today.slice(0, 4));
  const passed = view.daysToNext === null;
  const what =
    kind === 'together' && view.nextMilestone !== null
      ? t('ourDates.dayNumber', { n: view.nextMilestone })
      : timeText(time);
  const howFar =
    view.daysToNext === null ? headline(view) : t('ourDates.inDays', { count: view.daysToNext });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('dates.editA11y', {
        title,
        detail: `${longDay(day)}. ${what}. ${howFar}`,
      })}
      onPress={onPress}
      style={({ pressed }) => [
        styles.ticket,
        { backgroundColor: warm.card },
        passed && styles.passed,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.stub}>
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
          {t(`moods.month.${month}` as MessageKey)}
        </AppText>
        <AppText variant="display" color="coupleText">
          {formatNumber(dayOfMonth)}
        </AppText>
        {otherYear ? (
          <AppText variant="caption" color="textSecondary">
            {/* Digit by digit, so a year gets no separator. */}
            {[...String(year)].map((digit) => formatNumber(Number(digit))).join('')}
          </AppText>
        ) : null}
      </View>
      {/* The tear line, in dashes of its own: Android draws no one-sided dashed border. */}
      <View style={styles.tear}>
        {Array.from({ length: 7 }, (_, i) => (
          <View key={i} style={[styles.dash, { backgroundColor: theme.border }]} />
        ))}
      </View>
      <View style={styles.body}>
        <IconCircle icon={icon} size={44} />
        <View style={styles.text}>
          <AppText variant="bodyStrong" numberOfLines={2}>
            {title}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            {what}
          </AppText>
          <AppText variant="label" color={passed ? 'textSecondary' : 'coupleText'}>
            {howFar}
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}

/** V6-11: the Room's dates as events. Today's are large cards, the others tickets. */
export function DateList({
  dates,
  today,
  onEdit,
}: {
  dates: readonly SpecialDate[];
  today: string;
  onEdit: (dateId: string) => void;
}) {
  const now = useNow();
  const list = listDates(dates, today);
  return (
    <View style={styles.list}>
      {list.today.map((view) => (
        <TodayCard key={view.date.id} view={view} now={now} onPress={() => onEdit(view.date.id)} />
      ))}
      {[...list.coming, ...list.rest].map((view) => (
        <Ticket key={view.date.id} view={view} today={today} onPress={() => onEdit(view.date.id)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.snug },
  centered: { textAlign: 'center' },
  circle: { alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill },
  today: {
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
    borderRadius: Radius.xl + Spacing.two,
  },
  badge: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
  },
  ticket: { flexDirection: 'row', alignItems: 'stretch', borderRadius: Radius.xl },
  stub: { width: 76, alignItems: 'center', justifyContent: 'center', paddingVertical: Spacing.two },
  tear: { justifyContent: 'space-evenly', paddingVertical: Spacing.two },
  dash: { width: 2, height: 6, borderRadius: Radius.pill },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.snug,
    padding: Spacing.snug,
  },
  text: { flex: 1, gap: Spacing.half },
  passed: { opacity: 0.6 },
  pressed: { opacity: 0.7 },
});
