import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText, Banner, Button, EmptyState } from '@/components/ui';
import { FontFamily, MaxContentWidth, Spacing } from '@/constants/theme';
import { HabitCard } from '@/features/checkins/components/habit-card';
import {
  MenuButton,
  OverflowMenu,
  type MenuItem,
} from '@/features/checkins/components/overflow-menu';
import { SectionHeader } from '@/features/checkins/components/section-header';
import { TodayHero } from '@/features/checkins/components/today-hero';
import { TodaySkeleton } from '@/features/checkins/components/today-skeleton';
import { findCheckin, groupBySection } from '@/features/checkins/logic';
import { sectionProgress } from '@/features/checkins/today-view';
import { usePeople } from '@/features/checkins/use-people';
import { useStreak } from '@/features/checkins/use-streak';
import { useToday } from '@/features/checkins/use-today';
import { dueHabits } from '@/features/habits/schedule';
import { sectionLabel } from '@/features/sections/logic';
import { useSpaceAppearance } from '@/features/spaces/use-appearance';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

/**
 * F12 and F13: today's habits of a space, grouped by section. Opens from the spaces list.
 * R5: hero header, big-target habit cards, per-section progress, overflow menu, skeleton.
 */
export default function TodayScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const theme = useTheme();
  const { day, data, loading, error, userId, bump, reload, clearError } = useToday(id);
  const shared = useStreak(data, day);
  const { appearance, background, photoUrl } = useSpaceAppearance(id);
  const [menuOpen, setMenuOpen] = useState(false);

  const names = usePeople(data?.members.map((m) => m.user_id) ?? [], userId);
  // Habits that repeat on other weekdays are not due today (P4): not listed, not counted.
  const due = data ? dueHabits(data.habits, day) : [];
  const groups = data ? groupBySection(data.sections, due) : [];

  const menu: MenuItem[] = [
    {
      key: 'add',
      label: t('todayUi.addHabitCta'),
      icon: 'plus-circle-outline',
      onPress: () => router.push(`/habit/new?spaceId=${id}`),
    },
    {
      key: 'sections',
      label: t('today.manageSections'),
      icon: 'format-list-bulleted',
      onPress: () => router.push(`/spaces/${id}/sections`),
    },
    {
      key: 'settings',
      label: t('today.settings'),
      icon: 'cog-outline',
      onPress: () => router.push(`/spaces/${id}/settings`),
    },
  ];

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: t('today.title'),
          headerShadowVisible: false,
          headerStyle: { backgroundColor: theme.background },
          headerTintColor: theme.text,
          headerTitleStyle: { fontFamily: FontFamily.semibold },
          headerRight: () => <MenuButton onPress={() => setMenuOpen(true)} />,
        }}
      />
      <OverflowMenu visible={menuOpen} items={menu} onClose={() => setMenuOpen(false)} />

      {loading ? (
        <ScrollView
          contentContainerStyle={styles.list}
          accessible
          accessibilityLabel={t('polish.loading')}
          accessibilityLiveRegion="polite"
        >
          <TodaySkeleton />
        </ScrollView>
      ) : !data ? (
        <View style={styles.center}>
          <EmptyState
            icon="cloud-off-outline"
            title={t('today.loadFailed')}
            message={error ?? t('polish.loadFailedHint')}
            actionLabel={t('common.retry')}
            onAction={reload}
          />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {error ? <Banner tone="error" message={error} onDismiss={clearError} /> : null}
          {shared ? (
            <TodayHero
              title={appearance?.title ?? null}
              background={background}
              photoUrl={photoUrl}
              streak={shared.streak}
              streakCapped={shared.capped}
              done={shared.today.done}
              counted={shared.today.counted}
              week={shared.week}
              day={day}
              memberCount={data.members.length}
            />
          ) : null}

          {groups.length === 0 && data.habits.length > 0 ? (
            <AppText variant="body" color="textSecondary" style={styles.rest}>
              {t('scheduleP4.nothingToday')}
            </AppText>
          ) : null}

          {data.habits.length === 0 ? (
            <EmptyState
              icon="playlist-plus"
              title={t('todayUi.emptyTitle')}
              message={t('todayUi.emptyMessage')}
              actionLabel={t('todayUi.addHabitCta')}
              onAction={() => router.push(`/habit/new?spaceId=${id}`)}
            />
          ) : null}

          {groups.map(({ section, habits }) => {
            const progress = sectionProgress(habits, data.checkins, userId);
            return (
              <View key={section.id} style={styles.section}>
                <SectionHeader
                  title={sectionLabel(section.title)}
                  done={progress.done}
                  total={progress.total}
                />
                {habits.map((habit) => (
                  <HabitCard
                    key={habit.id}
                    habit={habit}
                    mine={userId ? findCheckin(data.checkins, habit.id, userId) : undefined}
                    members={data.members}
                    checkins={data.checkins}
                    together={shared?.together.has(habit.id) ?? false}
                    waiting={shared?.waiting.has(habit.id) ?? false}
                    userId={userId}
                    names={names}
                    onBump={bump}
                    onOpenMisbaha={() => router.push(`/spaces/${id}/misbaha/${habit.id}`)}
                    onEdit={() => router.push(`/habit/${habit.id}`)}
                  />
                ))}
              </View>
            );
          })}

          {data.habits.length > due.length && groups.length > 0 ? (
            <AppText variant="caption" color="textSecondary" style={styles.rest}>
              {t('scheduleP4.resting', { count: data.habits.length - due.length })}
            </AppText>
          ) : null}

          {data.habits.length > 0 ? (
            <Button
              title={t('todayUi.addHabitCta')}
              icon="plus"
              variant="secondary"
              size="lg"
              fullWidth
              onPress={() => router.push(`/habit/new?spaceId=${id}`)}
            />
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  rest: { textAlign: 'center' },
  list: {
    padding: Spacing.three,
    gap: Spacing.four,
    paddingBottom: Spacing.six,
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  section: { gap: Spacing.two + 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
