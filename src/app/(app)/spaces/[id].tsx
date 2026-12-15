import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { t } from '@/i18n';
import { sectionLabel } from '@/features/sections/logic';
import { HabitCard } from '@/features/checkins/components/habit-card';
import { findCheckin, groupBySection } from '@/features/checkins/logic';
import { useStreak } from '@/features/checkins/use-streak';
import { usePeople } from '@/features/checkins/use-people';
import { useToday } from '@/features/checkins/use-today';

/** F12 and F13: today's habits of a space, grouped by section. Opens from the spaces list. */
export default function TodayScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { day, data, loading, error, userId, bump, reload } = useToday(id);
  const shared = useStreak(data, day);

  const names = usePeople(data?.members.map((m) => m.user_id) ?? [], userId);
  const groups = data ? groupBySection(data.sections, data.habits) : [];

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: t('today.title') }} />
      {error ? (
        <ThemedText accessibilityRole="alert" style={styles.error}>
          {error}
        </ThemedText>
      ) : null}
      {loading ? (
        <ActivityIndicator style={styles.center} />
      ) : !data ? (
        <ThemedView style={styles.center}>
          <ThemedText themeColor="textSecondary">{t('today.loadFailed')}</ThemedText>
          <ThemedText type="linkPrimary" onPress={reload}>
            {t('common.retry')}
          </ThemedText>
        </ThemedView>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {shared ? (
            <ThemedView style={styles.header}>
              <ThemedText
                type="subtitle"
                accessibilityLabel={t('streak.label', { count: shared.streak })}
              >
                {`🔥 ${t(shared.capped ? 'streak.daysCapped' : 'streak.days', { count: shared.streak })}`}
              </ThemedText>
              {shared.today.counted > 0 ? (
                <ThemedText themeColor="textSecondary">
                  {t('today.together', { done: shared.today.done, total: shared.today.counted })}
                </ThemedText>
              ) : null}
              <ThemedView style={styles.week}>
                {shared.week.map((d) => (
                  <ThemedView
                    key={d.day}
                    style={[
                      styles.dot,
                      d.allDone
                        ? styles.dotDone
                        : d.counted === 0
                          ? styles.dotNone
                          : styles.dotMissed,
                    ]}
                  />
                ))}
              </ThemedView>
            </ThemedView>
          ) : null}
          {groups.length === 0 ? (
            <ThemedText themeColor="textSecondary">{t('today.noHabits')}</ThemedText>
          ) : null}
          {groups.map(({ section, habits }) => (
            <ThemedView key={section.id} style={styles.section}>
              <ThemedText type="smallBold" themeColor="textSecondary">
                {sectionLabel(section.title)}
              </ThemedText>
              {habits.map((habit) => (
                <HabitCard
                  key={habit.id}
                  habit={habit}
                  mine={userId ? findCheckin(data.checkins, habit.id, userId) : undefined}
                  members={data.members}
                  checkins={data.checkins}
                  together={shared?.together.has(habit.id) ?? false}
                  userId={userId}
                  names={names}
                  onBump={bump}
                  onOpenMisbaha={() => router.push(`/spaces/${id}/misbaha/${habit.id}`)}
                  onEdit={() => router.push(`/habit/${habit.id}`)}
                />
              ))}
            </ThemedView>
          ))}
          <ThemedText
            type="linkPrimary"
            accessibilityRole="link"
            onPress={() => router.push(`/habit/new?spaceId=${id}`)}
          >
            {t('today.addHabit')}
          </ThemedText>
          <ThemedText
            type="linkPrimary"
            accessibilityRole="link"
            onPress={() => router.push(`/spaces/${id}/sections`)}
          >
            {t('today.manageSections')}
          </ThemedText>
          <ThemedText
            type="linkPrimary"
            accessibilityRole="link"
            onPress={() => router.push(`/spaces/${id}/settings`)}
          >
            {t('today.settings')}
          </ThemedText>
        </ScrollView>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { padding: Spacing.three, gap: Spacing.four },
  header: { gap: Spacing.one, alignItems: 'center' },
  week: { flexDirection: 'row', gap: Spacing.two, paddingTop: Spacing.one },
  dot: { width: 14, height: 14, borderRadius: 7 },
  dotDone: { backgroundColor: '#2E9E5B' },
  dotMissed: { backgroundColor: '#C0392B' },
  dotNone: { backgroundColor: '#9AA0A6' },
  section: { gap: Spacing.two },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  error: { padding: Spacing.three, color: '#C0392B' },
});
