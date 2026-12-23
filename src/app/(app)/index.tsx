import { Stack, useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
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
  OfflineBanner,
  SkeletonList,
  SpaceRowSkeleton,
  type IconName,
} from '@/components/ui';
import { MinTarget, Radius, Sizes, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { greetingName } from '@/features/profile/logic';
import { RoomCard } from '@/features/room/components/room-card';
import { useMyAvatarUrl, useMyProfileName } from '@/features/profile/use-my-profile';
import { HomeSpaceRow } from '@/features/spaces/components/home-space-row';
import {
  dayPart,
  groupSpaces,
  isGroupCollapsed,
  isGroupFoldable,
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
 * Home (R11, QA #42): one short header (greeting, one [+] for "new space / join with a code",
 * the profile photo), then the spaces in small labelled sections by type. Each row shows the
 * space name, today's status, the people and the streak. No accordions: only a very long list
 * gets a fold control. Sign out lives in the profile.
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
  const morning = dayPart(new Date().getHours()) === 'morning';

  // #31: a habit added, edited or deleted on the space screen changes the counts here. The
  // Realtime subscription may be late or down, so the list also reloads whenever the home
  // comes back into view (the first focus is the initial load, which useSpaces already does).
  const seenFirstFocus = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (seenFirstFocus.current) void reload();
      seenFirstFocus.current = true;
    }, [reload]),
  );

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

  return (
    <View style={[styles.container, { backgroundColor: theme.background, paddingTop: insets.top }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.topBar}>
        <View style={styles.greeting}>
          <AppText variant="heading" accessibilityRole="header" numberOfLines={1}>
            {greeting}
          </AppText>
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
        <OfflineBanner />
        {error && spaces.length > 0 ? (
          <Banner tone="error" message={`${t('homeR4.loadFailed')}: ${error}`} />
        ) : null}

        {/* MA3-322: only once the list is known, so it never flashes 'no partner'. */}
        {!loading && (spaces.length > 0 || error === null) ? (
          <RoomCard spaces={spaces} myId={myId} />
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
            message={t('homeR6.emptyHint')}
          />
        ) : null}

        {groups.map((group) => {
          const title = t(`homeR5.group.${group.type}`);
          const foldable = isGroupFoldable(group.spaces.length);
          const collapsed = isGroupCollapsed(group.type, group.spaces.length, choices);
          return (
            <View key={group.type} style={styles.group}>
              <View style={styles.groupHeader} accessible accessibilityRole="header">
                <Icon name={GROUP_ICON[group.type]} size={16} color={group.type} />
                <AppText variant="label" color="textSecondary" style={styles.groupTitle}>
                  {`${title} · ${formatNumber(group.spaces.length)}`}
                </AppText>
              </View>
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
              {foldable ? (
                <IconButton
                  icon={collapsed ? 'chevron-down' : 'chevron-up'}
                  accessibilityLabel={
                    collapsed
                      ? t('homeR6.showMore', { count: group.spaces.length })
                      : t('homeR6.showLess')
                  }
                  onPress={() => setCollapsed(group.type, !collapsed)}
                />
              ) : null}
            </View>
          );
        })}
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
});
