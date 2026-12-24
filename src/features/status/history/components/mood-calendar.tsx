import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';
import { formatNumber } from '@/lib/format';

import { describeStatus } from '../../describe';
import type { Status } from '../../types';
import { dayKey, lastOf, monthGrid, WEEK_DAYS, type Month } from '../logic';

type Props = {
  month: Month;
  days: Map<string, Status[]>;
  userId: string;
  partnerId: string | undefined;
  partnerName: string;
  selected: string | null;
  onSelect: (day: string) => void;
};

/** A month of small faces: mine above, my partner's below. A tap shows the whole day. */
export function MoodCalendar({
  month,
  days,
  userId,
  partnerId,
  partnerName,
  selected,
  onSelect,
}: Props) {
  const theme = useTheme();
  const { t } = useTranslation();

  const face = (status: Status | undefined, background: string) => (
    <View style={[styles.face, status && { backgroundColor: background }]}>
      <AppText style={styles.emoji} maxFontSizeMultiplier={1.2}>
        {status ? describeStatus(status, t).emoji : ''}
      </AppText>
    </View>
  );

  return (
    <View style={styles.grid}>
      <View style={styles.week}>
        {WEEK_DAYS.map((weekday) => (
          <AppText
            key={weekday}
            variant="caption"
            color="textSecondary"
            style={styles.weekday}
            accessibilityLabel={t(`todayUi.day.long.${weekday}` as MessageKey)}
          >
            {t(`todayUi.day.short.${weekday}` as MessageKey)}
          </AppText>
        ))}
      </View>
      {monthGrid(month).map((week, row) => (
        <View key={row} style={styles.week}>
          {week.map((date, column) => {
            if (date === null) return <View key={column} style={styles.cell} />;
            const key = dayKey(month, date);
            const mine = lastOf(days.get(key), userId);
            const theirs = partnerId ? lastOf(days.get(key), partnerId) : undefined;
            const spoken = [
              formatNumber(date),
              mine ? t('mood.a11yMine', { status: describeStatus(mine, t).label }) : null,
              theirs
                ? t('mood.a11yTheirs', {
                    name: partnerName,
                    status: describeStatus(theirs, t).label,
                  })
                : null,
            ]
              .filter(Boolean)
              .join('. ');
            return (
              <Pressable
                key={column}
                accessibilityRole="button"
                accessibilityLabel={spoken}
                accessibilityState={{ selected: selected === key }}
                onPress={() => onSelect(key)}
                style={[
                  styles.cell,
                  { borderColor: selected === key ? theme.couple : 'transparent' },
                ]}
              >
                <AppText variant="caption" color="textSecondary">
                  {formatNumber(date)}
                </AppText>
                {face(mine, theme.coupleSoft)}
                {face(theirs, theme.surfaceSoft)}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: Spacing.half },
  week: { flexDirection: 'row', gap: Spacing.half },
  weekday: { flex: 1, textAlign: 'center' },
  cell: {
    flex: 1,
    minHeight: MinTarget,
    alignItems: 'center',
    gap: Spacing.half,
    paddingVertical: Spacing.half,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: Radius.md,
  },
  face: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 16, lineHeight: 24, textAlign: 'center' },
});
