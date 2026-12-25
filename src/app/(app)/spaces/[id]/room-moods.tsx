import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, EmptyState, IconButton, ScreenHeader } from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { dayLabel } from '@/features/room/day-label';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { describeStatus } from '@/features/status/describe';
import { MoodCalendar } from '@/features/status/history/components/mood-calendar';
import { byDay, isBefore, monthOf, shiftMonth } from '@/features/status/history/logic';
import { useMoodMonth } from '@/features/status/history/use-mood-month';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';
import { formatClockTime, toLocalDateString } from '@/lib/date';
import { formatNumber } from '@/lib/format';

/** MA3-11 (CP6): how we have been, month by month. Behind the date lock. */
export default function RoomMoodsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { userId = '', partnerId, partnerName } = useCoupleRoom(id);
  const current = monthOf(new Date());
  const [month, setMonth] = useState(current);
  const [selected, setSelected] = useState<string | null>(() => toLocalDateString());
  const { rows, error, retry } = useMoodMonth(id, month);

  const days = byDay(rows ?? [], partnerId ? [userId, partnerId] : [userId]);
  const entries = selected ? (days.get(selected) ?? []) : [];
  const year = formatNumber(month.year).replace(/[,٬]/g, '');
  const title = `${t(`moods.month.${month.month}` as MessageKey)} ${year}`;

  function show(by: number) {
    setMonth(shiftMonth(month, by));
    setSelected(null);
  }

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[
        styles.screen,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
      ]}
    >
      <ScreenHeader title={t('moods.title')} onBack={() => router.back()} />
      <View style={styles.months}>
        <IconButton
          icon="chevron-left"
          size={28}
          accessibilityLabel={t('moods.previous')}
          onPress={() => show(-1)}
        />
        <AppText variant="heading" accessibilityLiveRegion="polite" style={styles.month}>
          {title}
        </AppText>
        <IconButton
          icon="chevron-right"
          size={28}
          accessibilityLabel={t('moods.next')}
          disabled={!isBefore(month, current)}
          onPress={() => show(1)}
        />
      </View>

      {!rows ? (
        error ? (
          <EmptyState
            icon="cloud-off-outline"
            title={t('moods.failed')}
            actionLabel={t('common.retry')}
            onAction={retry}
          />
        ) : (
          <ActivityIndicator color={theme.primary} accessibilityLabel={t('polish.loading')} />
        )
      ) : (
        <>
          <AppText variant="caption" color="textSecondary" style={styles.legend}>
            {t('moods.legend', { name: partnerName })}
          </AppText>
          <MoodCalendar
            month={month}
            days={days}
            userId={userId}
            partnerId={partnerId}
            partnerName={partnerName}
            selected={selected}
            onSelect={setSelected}
          />
          {selected ? (
            <View style={styles.day}>
              <AppText variant="heading">{dayLabel(selected)}</AppText>
              {entries.length === 0 ? (
                <AppText color="textSecondary">{t('moods.dayEmpty')}</AppText>
              ) : (
                entries.map((entry) => {
                  const { emoji, label } = describeStatus(entry, t);
                  const who = entry.user_id === userId ? t('search.you') : partnerName;
                  return (
                    <View key={entry.id} accessible style={styles.entry}>
                      <AppText variant="title">{emoji}</AppText>
                      <View style={styles.flex}>
                        <AppText>{label}</AppText>
                        <AppText variant="caption" color="textSecondary">
                          {`${who} · ${formatClockTime(entry.created_at)}`}
                        </AppText>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
  },
  months: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  month: { flex: 1, textAlign: 'center' },
  legend: { textAlign: 'center' },
  day: { gap: Spacing.two, paddingTop: Spacing.two },
  entry: { flexDirection: 'row', alignItems: 'center', gap: Spacing.snug },
});
