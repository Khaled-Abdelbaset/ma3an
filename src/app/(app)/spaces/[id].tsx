import { useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  Dialog,
  EmptyState,
  Icon,
  ListRow,
  OfflineBanner,
  type IconName,
} from '@/components/ui';
import { MaxContentWidth, Radius, Sizes, Spacing } from '@/constants/theme';
import { DayStrip } from '@/features/checkins/components/day-strip';
import { HabitRow } from '@/features/checkins/components/habit-row';
import { HabitSheet } from '@/features/checkins/components/habit-sheet';
import { MissedDaysSheet } from '@/features/checkins/components/missed-days-sheet';
import { OverflowMenu, type MenuItem } from '@/features/checkins/components/overflow-menu';
import { SectionHeader } from '@/features/checkins/components/section-header';
import { SpaceListSkeleton, SpaceTopSkeleton } from '@/features/checkins/components/space-skeleton';
import { SpaceSheet } from '@/features/checkins/components/space-sheet';
import { SpaceTop, type Face } from '@/features/checkins/components/space-top';
import { findCheckin, groupBySection } from '@/features/checkins/logic';
import {
  dayBreakdown,
  otherMembers,
  restingHabits,
  defaultGradient,
  spaceHeroPalette,
} from '@/features/checkins/space-view';
import {
  isSectionCollapsed,
  moreRows,
  notDoneFirst,
  visibleRows,
} from '@/features/checkins/section-list';
import { sectionProgress, weekdayOf } from '@/features/checkins/today-view';
import { useSectionChoices } from '@/features/checkins/use-section-choices';
import { usePeopleState } from '@/features/checkins/use-people';
import { useStreak } from '@/features/checkins/use-streak';
import { useToday } from '@/features/checkins/use-today';
import { displayName, withNickname } from '@/features/checkins/people';
import { formatNumber } from '@/lib/format';
import { dueHabits } from '@/features/habits/schedule';
import { hasUnfinished } from '@/features/pings/logic';
import { MemberSheet, type SheetMember } from '@/features/profile/components/member-sheet';
import { sectionLabel } from '@/features/sections/logic';
import { removeMember } from '@/features/spaces/api';
import { SpaceBackground } from '@/features/spaces/components/space-background';
import { canRemoveMember, hasMissingMembers, isInvitable } from '@/features/spaces/logic';
import type { SpaceType } from '@/features/spaces/types';
import { StatusSheet } from '@/features/spaces/components/status-sheet';
import { useSpaceAppearance } from '@/features/spaces/use-appearance';
import { useSpaces } from '@/features/spaces/use-spaces';
import { StatusStrip } from '@/features/status/components/status-strip';
import { useKeepPrevious } from '@/hooks/use-keep-previous';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';
import { forgetSpaceLater } from '@/lib/query/invalidate';
import { queryKeys } from '@/lib/query/keys';

/**
 * F12 and F13, redesigned (R12): the space's own background fills the whole screen; on it the
 * faces, the streak and the 7-day strip; below, a rounded content sheet with compact habit
 * rows. A couple shows two faces and no member list, a group an avatar row, a personal space
 * just its name. Tapping a row opens the habit sheet, a face the member sheet, a past day the
 * read-only missed-days sheet.
 */
export default function SpaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { day, data, loading, error, userId, bump, reload, clearError } = useToday(id);
  const queryClient = useQueryClient();
  const shared = useKeepPrevious(useStreak(data, day, id));
  const {
    appearance,
    background,
    photoUrl,
    settled: appearanceSettled,
    reload: reloadAppearance,
  } = useSpaceAppearance(id);
  const { spaces, loading: spacesLoading } = useSpaces();
  const space = useKeepPrevious(spaces.find((s) => s.id === id));
  // The name leads the top (#47): the cached appearance, or the list of spaces until it answers.
  const title = useKeepPrevious(appearance?.title ?? space?.title ?? null) ?? null;
  // The owner deleted this space (or removed me) while it is open: it vanishes from my list.
  const wasListed = useRef(false);
  const isListed = spaces.some((s) => s.id === id);
  useEffect(() => {
    if (isListed) wasListed.current = true;
    else if (wasListed.current && !spacesLoading) {
      if (userId) forgetSpaceLater(queryClient, userId, id);
      router.replace('/' as Href);
    }
  }, [isListed, spacesLoading, router, queryClient, userId, id]);

  const [menuOpen, setMenuOpen] = useState(false);
  const [habitId, setHabitId] = useState<string | null>(null);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [missedDay, setMissedDay] = useState<string | null>(null);
  const [restingOpen, setRestingOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [topHeight, setTopHeight] = useState(0);
  const sections = useSectionChoices(id);
  // Extra rows asked for with "show more", by section id (#40).
  const [extraRows, setExtraRows] = useState<Record<string, number>>({});
  const [removing, setRemoving] = useState<string | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const { names, settled: namesSettled } = usePeopleState(
    data?.members.map((m) => m.user_id) ?? [],
    userId,
    id,
  );

  // A nickname saved in the member sheet is written into the shared names at once; the list
  // of spaces (Home shows nicknames too) is refreshed.
  function nicknameSaved(uid: string, nickname: string | null) {
    if (userId) {
      queryClient.setQueriesData<typeof names>(
        { queryKey: queryKeys.peopleOf(userId, id) },
        (old) => (old ? withNickname(old, uid, nickname) : old),
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.spaces(userId) });
    }
  }

  // The hero (title, background, faces, streak) is drawn once from one consistent snapshot:
  // the last copy at once, or a single skeleton on the very first visit.
  const heroReady = !!data && !!shared && shared.ready && appearanceSettled && namesSettled;

  const members = data?.members ?? [];
  // The space type picks the layout; until the list of spaces answers, guess from the count.
  const type: SpaceType =
    space?.type ?? (members.length >= 3 ? 'group' : members.length === 2 ? 'couple' : 'personal');
  const palette = spaceHeroPalette(background, type, theme);

  // Habits that repeat on other weekdays are not due today (P4): not in the sections, not
  // counted, but still reachable from the "resting" list and its habit sheet.
  const due = data ? dueHabits(data.habits, day) : [];
  const resting = data ? restingHabits(data.habits, due) : [];
  const groups = data ? groupBySection(data.sections, due) : [];

  const others = otherMembers(members, userId);
  const me = members.find((m) => m.user_id === userId);
  const faces: Face[] = [...(me ? [me] : []), ...others].map((m) => ({
    userId: m.user_id,
    isMe: m.user_id === userId,
    name:
      m.user_id === userId
        ? names.profiles[m.user_id] || t('common.you')
        : displayName(m.user_id, names),
    uri: names.avatars?.[m.user_id],
  }));
  const partner = type === 'couple' ? others[0] : undefined;
  const coupleNames = partner
    ? t('spaceR12.coupleNames', {
        me: names.profiles[userId ?? ''] || t('common.you'),
        partner: displayName(partner.user_id, names),
      })
    : null;

  const canInvite =
    !!space &&
    isInvitable(space.type) &&
    !!space.inviteCode &&
    hasMissingMembers(space.memberCount, space.maxMembers);
  const inviteLabel = type === 'couple' ? t('spaceR12.invitePartner') : t('spaceR12.invitePeople');
  const addHabit = () => router.push(`/habit/new?spaceId=${id}`);
  const openInvite = () => router.push(`/spaces/${id}/invite`);
  const openRoom = () => router.push(`/spaces/${id}/room`);
  const openSettings = () => router.push(`/spaces/${id}/settings`);

  const menu: MenuItem[] = [
    ...(partner
      ? [
          {
            key: 'room',
            label: t('room.open'),
            icon: 'chat-outline' as IconName,
            onPress: openRoom,
          },
        ]
      : []),
    { key: 'add', label: t('todayUi.addHabitCta'), icon: 'plus-circle-outline', onPress: addHabit },
    {
      key: 'sections',
      label: t('today.manageSections'),
      icon: 'format-list-bulleted',
      onPress: () => router.push(`/spaces/${id}/sections`),
    },
    ...(canInvite
      ? [
          {
            key: 'invite',
            label: inviteLabel,
            icon: 'account-plus-outline' as IconName,
            onPress: openInvite,
          },
        ]
      : []),
    ...(type === 'group'
      ? [
          {
            key: 'members',
            label: t('spaceR12.members'),
            icon: 'account-group-outline' as IconName,
            onPress: openSettings,
          },
        ]
      : []),
    { key: 'settings', label: t('today.settings'), icon: 'cog-outline', onPress: openSettings },
  ];

  const sheetHabit = data?.habits.find((h) => h.id === habitId) ?? null;
  const sheetMember: SheetMember | null = memberId
    ? {
        userId: memberId,
        name: names.profiles[memberId] || t('common.member'),
        avatarUri: names.avatars?.[memberId],
        nickname: names.nicknames[memberId]?.trim() || null,
      }
    : null;
  const iAmOwner = members.some((m) => m.user_id === userId && m.role === 'owner');
  const breakdown =
    missedDay && data && shared
      ? dayBreakdown(missedDay, data.habits, data.members, shared.finishes)
      : null;

  async function confirmRemove() {
    if (!removing) return;
    setRemoveBusy(true);
    const result = await removeMember(id, removing);
    setRemoveBusy(false);
    setRemoving(null);
    if (result.error !== null) setActionError(`${t('settings.removeFailed')}: ${result.error}`);
    reload();
  }

  const topBarStyle = [styles.bar, { top: insets.top, height: Sizes.topBar }];
  const barButton = [styles.barButton, { backgroundColor: palette.overlay }];

  return (
    <SpaceBackground
      background={background}
      photoUrl={photoUrl}
      gradient={defaultGradient(background, type, theme)}
      style={[styles.container, { backgroundColor: palette.background }]}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar style={palette.foreground.toUpperCase() === '#FFFFFF' ? 'light' : 'dark'} />

      <View
        onLayout={(e) => setTopHeight(e.nativeEvent.layout.height)}
        style={[styles.hero, { paddingTop: insets.top + Sizes.topBar }]}
      >
        {!data || !shared || !heroReady ? (
          loading || (data && !heroReady) ? (
            <SpaceTopSkeleton />
          ) : null
        ) : (
          <>
            <SpaceTop
              type={type}
              title={title}
              faces={faces}
              streak={shared.streak}
              streakCapped={shared.capped}
              done={shared.today.done}
              counted={shared.today.counted}
              palette={palette}
              coupleNames={coupleNames}
              status={appearance?.status ?? null}
              onEditStatus={() => setStatusOpen(true)}
              onOpenFace={setMemberId}
              onOpenAll={openSettings}
            />
            <DayStrip week={shared.week} today={day} palette={palette} onOpenDay={setMissedDay} />
          </>
        )}
      </View>

      <SpaceSheet
        topBarBottom={insets.top + Sizes.topBar}
        topHeight={topHeight}
        bottomInset={insets.bottom}
      >
        <View style={styles.sheetBody}>
          {loading && !data ? (
            <SpaceListSkeleton />
          ) : !data ? (
            <EmptyState
              icon="cloud-off-outline"
              title={t('today.loadFailed')}
              message={error ?? t('polish.loadFailedHint')}
              actionLabel={t('common.retry')}
              onAction={reload}
            />
          ) : (
            <>
              <OfflineBanner />
              {error ? <Banner tone="error" message={error} onDismiss={clearError} /> : null}
              {actionError ? (
                <Banner tone="error" message={actionError} onDismiss={() => setActionError(null)} />
              ) : null}

              {type === 'couple' ? (
                <StatusStrip
                  spaceId={id}
                  partnerId={partner?.user_id}
                  partnerName={partner ? displayName(partner.user_id, names) : ''}
                />
              ) : null}

              {partner && type === 'couple' ? (
                <ListRow
                  height={Sizes.habitRow}
                  title={t('room.open')}
                  subtitle={t('room.openHint')}
                  accessibilityLabel={`${t('room.open')}. ${t('room.openHint')}`}
                  onPress={openRoom}
                  leading={<Icon name="chat-outline" size={22} color="couple" />}
                  trailing={<Icon name="chevron-right" size={20} color="textSecondary" />}
                />
              ) : null}

              {partner === undefined && type === 'couple' && canInvite ? (
                <View style={[styles.invite, { backgroundColor: theme.coupleSoft }]}>
                  <Icon name="heart-outline" size={22} color="couple" />
                  <AppText variant="body" color="coupleText" style={styles.grow}>
                    {t('spaceR12.invitePartnerHint')}
                  </AppText>
                  <Button
                    title={t('spaceR12.invitePartner')}
                    size="md"
                    variant="primary"
                    onPress={openInvite}
                  />
                </View>
              ) : null}

              {groups.length === 0 && data.habits.length > 0 ? (
                <AppText variant="body" color="textSecondary" style={styles.center}>
                  {t('scheduleP4.nothingToday')}
                </AppText>
              ) : null}

              {data.habits.length === 0 ? (
                <EmptyState
                  icon="playlist-plus"
                  title={t('todayUi.emptyTitle')}
                  message={t('todayUi.emptyMessage')}
                  actionLabel={t('todayUi.addHabitCta')}
                  onAction={addHabit}
                />
              ) : null}

              {groups.map(({ section, habits: sectionHabits }) => {
                const progress = sectionProgress(sectionHabits, data.checkins, userId);
                const doneIds = new Set(
                  data.checkins
                    .filter((c) => c.user_id === userId && c.completed_at !== null)
                    .map((c) => c.habit_id),
                );
                const habits = notDoneFirst(sectionHabits, doneIds);
                const extra = extraRows[section.id] ?? 0;
                const shown = habits.slice(0, visibleRows(habits.length, extra));
                const more = moreRows(habits.length, extra);
                const collapsed = isSectionCollapsed(
                  sections.choices,
                  section.id,
                  progress.done,
                  progress.total,
                );
                return (
                  <View key={section.id} style={styles.section}>
                    <SectionHeader
                      title={sectionLabel(section)}
                      done={progress.done}
                      total={progress.total}
                      collapsed={collapsed}
                      onToggle={() => sections.set(section.id, !collapsed)}
                    />
                    {(collapsed ? [] : shown).map((habit) => (
                      <HabitRow
                        key={habit.id}
                        habit={habit}
                        mine={userId ? findCheckin(data.checkins, habit.id, userId) : undefined}
                        members={data.members}
                        checkins={data.checkins}
                        spaceType={type}
                        userId={userId}
                        names={names}
                        together={shared?.together.has(habit.id) ?? false}
                        waiting={shared?.waiting.has(habit.id) ?? false}
                        onBump={bump}
                        onOpen={() => setHabitId(habit.id)}
                        onOpenMisbaha={() => router.push(`/spaces/${id}/misbaha/${habit.id}`)}
                      />
                    ))}
                    {!collapsed && more > 0 ? (
                      <Button
                        title={t('spaceSheet.showMore', { count: formatNumber(more) })}
                        variant="ghost"
                        size="md"
                        onPress={() =>
                          setExtraRows((rows) => ({ ...rows, [section.id]: extra + more }))
                        }
                      />
                    ) : null}
                  </View>
                );
              })}

              {resting.length > 0 ? (
                <View style={styles.section}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: restingOpen }}
                    onPress={() => setRestingOpen((open) => !open)}
                    style={styles.restingHead}
                  >
                    <AppText variant="caption" color="textSecondary" style={styles.grow}>
                      {t('scheduleP4.resting', { count: resting.length })}
                    </AppText>
                    <Icon
                      name={restingOpen ? 'chevron-up' : 'chevron-down'}
                      size={20}
                      color="textSecondary"
                    />
                  </Pressable>
                  {restingOpen ? (
                    <>
                      <AppText variant="caption" color="textSecondary">
                        {t('spaceR12.restingHint')}
                      </AppText>
                      {resting.map((habit) => (
                        <ListRow
                          key={habit.id}
                          height={Sizes.personalRow}
                          title={habit.title}
                          subtitle={t('spaceR12.notDueToday')}
                          accessibilityLabel={t('spaceR12.habitOpen', { title: habit.title })}
                          onPress={() => setHabitId(habit.id)}
                          trailing={<Icon name="chevron-right" size={20} color="textSecondary" />}
                        />
                      ))}
                    </>
                  ) : null}
                </View>
              ) : null}

              {data.habits.length > 0 ? (
                <Button
                  title={t('todayUi.addHabitCta')}
                  icon="plus"
                  variant="secondary"
                  onPress={addHabit}
                  style={styles.add}
                />
              ) : null}
            </>
          )}
        </View>
      </SpaceSheet>

      <View style={topBarStyle} pointerEvents="box-none">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          hitSlop={4}
          onPress={() => router.back()}
          style={barButton}
        >
          <Icon name="arrow-left" size={22} color={palette.foreground} />
        </Pressable>
        <View style={styles.barEnd}>
          {canInvite && type === 'group' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={inviteLabel}
              hitSlop={4}
              onPress={openInvite}
              style={barButton}
            >
              <Icon name="account-plus-outline" size={22} color={palette.foreground} />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('todayUi.menu')}
            hitSlop={4}
            onPress={() => setMenuOpen(true)}
            style={barButton}
          >
            <Icon name="dots-vertical" size={22} color={palette.foreground} />
          </Pressable>
        </View>
      </View>

      <OverflowMenu visible={menuOpen} items={menu} onClose={() => setMenuOpen(false)} />

      <HabitSheet
        habit={sheetHabit}
        sectionTitle={sectionLabel(
          data?.sections.find((x) => x.id === sheetHabit?.section_id) ?? { title: '' },
        )}
        due={sheetHabit ? due.some((h) => h.id === sheetHabit.id) : true}
        members={members}
        checkins={data?.checkins ?? []}
        userId={userId}
        names={names}
        together={sheetHabit ? (shared?.together.has(sheetHabit.id) ?? false) : false}
        waiting={sheetHabit ? (shared?.waiting.has(sheetHabit.id) ?? false) : false}
        onBump={bump}
        onEdit={(habit) => {
          setHabitId(null);
          router.push(`/habit/${habit.id}`);
        }}
        onOpenMisbaha={(habit) => {
          setHabitId(null);
          router.push(`/spaces/${id}/misbaha/${habit.id}`);
        }}
        onDismiss={() => setHabitId(null)}
      />

      <MemberSheet
        member={sheetMember}
        spaceId={id}
        isCouple={type === 'couple'}
        myId={userId}
        onSaved={nicknameSaved}
        canRemind={
          type !== 'personal' &&
          !!data &&
          !!memberId &&
          memberId !== userId &&
          hasUnfinished(
            memberId,
            due.map((h) => h.id),
            data.checkins,
          )
        }
        onRemove={
          type === 'group' && memberId && canRemoveMember(iAmOwner, userId, memberId)
            ? (uid) => {
                setMemberId(null);
                setRemoving(uid);
              }
            : undefined
        }
        onDismiss={() => setMemberId(null)}
      />

      <StatusSheet
        visible={statusOpen}
        spaceId={id}
        current={appearance?.status ?? null}
        onDismiss={() => setStatusOpen(false)}
        onSaved={reloadAppearance}
      />

      <MissedDaysSheet
        breakdown={breakdown}
        dayName={missedDay ? t(`todayUi.day.long.${weekdayOf(missedDay)}` as MessageKey) : ''}
        userId={userId}
        names={names}
        onDismiss={() => setMissedDay(null)}
      />

      <Dialog
        visible={removing !== null}
        title={t('settings.removeTitle')}
        message={t('settings.removeConfirm', {
          name: removing ? displayName(removing, names) : '',
        })}
        onDismiss={() => setRemoving(null)}
        actions={[
          {
            label: t('common.remove'),
            variant: 'danger',
            loading: removeBusy,
            onPress: confirmRemove,
          },
          { label: t('common.cancel'), variant: 'ghost', onPress: () => setRemoving(null) },
        ]}
      />
    </SpaceBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  hero: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
    gap: Spacing.three,
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  sheetBody: {
    gap: Sizes.sectionGap,
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  section: { gap: Sizes.rowGap },
  grow: { flex: 1 },
  center: { textAlign: 'center' },
  add: { alignSelf: 'flex-end' },
  invite: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.two,
    padding: Spacing.snug,
    borderRadius: Radius.lg,
  },
  restingHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 40 },
  bar: {
    position: 'absolute',
    start: 0,
    end: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
  },
  barEnd: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  barButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
