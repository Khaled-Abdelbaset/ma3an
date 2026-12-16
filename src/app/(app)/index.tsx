import { Stack, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Avatar,
  Banner,
  BottomSheet,
  CoupleTileSkeleton,
  EmptyState,
  Icon,
  IconButton,
  ListRow,
  SkeletonList,
  SpaceRowSkeleton,
  type IconName,
} from '@/components/ui';
import { MinTarget, Radius, Sizes, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { greetingName } from '@/features/profile/logic';
import { useMyAvatarUrl, useMyProfileName } from '@/features/profile/use-my-profile';
import { HomeSpaceRow } from '@/features/spaces/components/home-space-row';
import {
  dayPart,
  groupSpaces,
  homeSummary,
  isGroupCollapsed,
  spaceStatus,
} from '@/features/spaces/home-groups';
import type { SpaceType } from '@/features/spaces/types';
import { useHomeCollapsed } from '@/features/spaces/use-home-collapsed';
import { useSpaces } from '@/features/spaces/use-spaces';
import { useKeepPrevious } from '@/hooks/use-keep-previous';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';
import { loadState } from '@/lib/loading';

const GROUP_ICON: Record<SpaceType, IconName> = {
  couple: 'heart',
  group: 'account-group-outline',
  personal: 'account-outline',
};

/**
 * Home (R11): a greeting and one quiet line, then spaces grouped by type (couple, group,
 * personal) as compact rows that fold. One [+] opens "new space / join with a code"; the same two
 * actions repeat at the end of the list. Sign out lives in the profile.
 */
export default function SpacesScreen() {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t, formatNumber } = useTranslation();
  const { session } = useSession();
  const myId = session?.user.id;
  const profileName = useMyProfileName();
  const avatarUrl = useKeepPrevious(useMyAvatarUrl());
  const name = useKeepPrevious(
    greetingName(profileName, session?.user.user_metadata?.name as string | undefined),
  );
  const { spaces, loading, error, reload } = useSpaces();
  const { choices, set: setCollapsed } = useHomeCollapsed();
  const [refreshing, setRefreshing] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const state = loadState({ hasData: spaces.length > 0, loading, error: error !== null });
  const loaded = !loading && spaces.length === 0 && error === null;
  const groups = groupSpaces(spaces);
  const summary = homeSummary(spaces);
  const morning = dayPart(new Date().getHours()) === 'morning';

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  function go(path: string) {
    setAddOpen(false);
    router.push(path as Href);
  }

  const greeting = name
    ? t(morning ? 'homeR5.greetingMorning' : 'homeR5.greetingEvening', { name })
    : t(morning ? 'homeR5.greetingMorningAnon' : 'homeR5.greetingEveningAnon');
  const line =
    summary.total === 0
      ? t('homeR5.lineNone')
      : summary.bestStreak > 0
        ? `${t('homeR5.line', { done: summary.done, total: summary.total })} · ${t('streak.days', { count: summary.bestStreak })}`
        : t('homeR5.line', { done: summary.done, total: summary.total });

  return (
    <View style={[styles.container, { backgroundColor: theme.background, paddingTop: insets.top }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.topBar}>
        <View style={styles.greeting}>
          <AppText variant="heading" accessibilityRole="header" numberOfLines={1}>
            {greeting}
          </AppText>
          {state === 'skeleton' ? null : (
            <AppText variant="caption" color="textSecondary" numberOfLines={1}>
              {line}
            </AppText>
          )}
        </View>
        <IconButton
          icon="plus"
          tone="primary"
          accessibilityLabel={t('homeR5.addA11y')}
          onPress={() => setAddOpen(true)}
        />
        <Pressable
          onPress={() => router.push('/profile' as Href)}
          accessibilityRole="button"
          accessibilityLabel={t('homeR5.profileA11y')}
          style={styles.profile}
        >
          <Avatar name={name ?? t('common.member')} uri={avatarUrl} size={36} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + Spacing.five }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={[theme.primary]}
            progressBackgroundColor={theme.surface}
          />
        }
      >
        {error && spaces.length > 0 ? (
          <Banner tone="error" message={`${t('homeR4.loadFailed')}: ${error}`} />
        ) : null}

        {state === 'skeleton' && !loaded ? (
          <View
            style={styles.group}
            accessible
            accessibilityLabel={t('homeR4.loading')}
            accessibilityLiveRegion="polite"
          >
            <CoupleTileSkeleton />
            <SkeletonList count={3}>{() => <SpaceRowSkeleton />}</SkeletonList>
          </View>
        ) : null}

        {state === 'error' ? (
          <EmptyState
            icon="cloud-off-outline"
            title={t('polish.spacesLoadFailed')}
            message={`${t('polish.loadFailedHint')} (${error})`}
            actionLabel={t('common.retry')}
            onAction={reload}
          />
        ) : null}

        {loaded ? (
          <EmptyState
            icon="heart-outline"
            title={t('homeR5.emptyTitle')}
            message={t('homeR5.emptyMessage')}
            actionLabel={t('homeR5.emptyStart')}
            onAction={() => go('/spaces/new')}
          />
        ) : null}
        {loaded ? (
          <Pressable
            onPress={() => go('/spaces/join')}
            accessibilityRole="button"
            style={styles.textRow}
          >
            <AppText color="primaryText" variant="label">
              {t('homeR5.emptyJoin')}
            </AppText>
          </Pressable>
        ) : null}

        {groups.map((group) => {
          const title = t(`homeR5.group.${group.type}`);
          const collapsed = isGroupCollapsed(group.type, group.spaces.length, choices);
          return (
            <View key={group.type} style={styles.group}>
              <Pressable
                onPress={() => setCollapsed(group.type, !collapsed)}
                accessibilityRole="button"
                accessibilityState={{ expanded: !collapsed }}
                accessibilityLabel={t('homeR5.group.toggleA11y', {
                  title,
                  count: group.spaces.length,
                })}
                style={styles.groupHeader}
              >
                <Icon name={GROUP_ICON[group.type]} size={16} color={group.type} />
                <AppText variant="label" color="textSecondary" style={styles.groupTitle}>
                  {title}
                </AppText>
                <AppText variant="label" color="textSecondary">
                  {formatNumber(group.spaces.length)}
                </AppText>
                <Icon
                  name={collapsed ? 'chevron-down' : 'chevron-up'}
                  size={18}
                  color="textSecondary"
                />
              </Pressable>
              {collapsed
                ? null
                : group.spaces.map((space) => (
                    <HomeSpaceRow
                      key={space.id}
                      space={space}
                      myId={myId}
                      onOpen={() =>
                        router.push(
                          (spaceStatus(space) === 'waiting' && space.isOwner
                            ? `/spaces/${space.id}/invite`
                            : `/spaces/${space.id}`) as Href,
                        )
                      }
                    />
                  ))}
            </View>
          );
        })}

        {groups.length > 0 ? (
          <View style={styles.endRow}>
            <Pressable
              onPress={() => go('/spaces/new')}
              accessibilityRole="button"
              style={styles.textRow}
            >
              <AppText color="primaryText" variant="label">
                {t('homeR5.endNew')}
              </AppText>
            </Pressable>
            <AppText color="textSecondary">·</AppText>
            <Pressable
              onPress={() => go('/spaces/join')}
              accessibilityRole="button"
              style={styles.textRow}
            >
              <AppText color="primaryText" variant="label">
                {t('homeR5.endJoin')}
              </AppText>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      <BottomSheet
        visible={addOpen}
        onDismiss={() => setAddOpen(false)}
        accessibilityLabel={t('homeR5.addSheetTitle')}
      >
        <AppText variant="heading">{t('homeR5.addSheetTitle')}</AppText>
        <ListRow
          accent="couple"
          title={t('homeR5.addNew')}
          subtitle={t('homeR5.addNewHint')}
          onPress={() => go('/spaces/new')}
          leading={<Icon name="heart-outline" size={24} color="coupleText" />}
        />
        <ListRow
          title={t('homeR5.addJoin')}
          subtitle={t('homeR5.addJoinHint')}
          onPress={() => go('/spaces/join')}
          leading={<Icon name="key-variant" size={24} color="primaryText" />}
        />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    minHeight: Sizes.topBar,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  greeting: { flex: 1 },
  profile: {
    width: MinTarget,
    height: MinTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.lg,
  },
  list: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two, gap: Sizes.sectionGap },
  group: { gap: Sizes.rowGap },
  groupHeader: {
    minHeight: MinTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  groupTitle: { flex: 1 },
  endRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  textRow: { minHeight: MinTarget, justifyContent: 'center', paddingHorizontal: Spacing.two },
});
