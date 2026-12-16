import { Stack, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Avatar,
  Banner,
  Button,
  Card,
  EmptyState,
  Icon,
  ProgressRing,
  Skeleton,
} from '@/components/ui';
import { MinTarget, Spacing } from '@/constants/theme';
import { signOut } from '@/features/auth/api';
import { useSession } from '@/features/auth/session-provider';
import { greetingName } from '@/features/profile/logic';
import { useMyAvatarUrl, useMyProfileName } from '@/features/profile/use-my-profile';
import { SpaceCard } from '@/features/spaces/components/space-card';
import { homeTotals, progressFraction } from '@/features/spaces/home';
import { useSpaces } from '@/features/spaces/use-spaces';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';

/**
 * My spaces (F8, R4): greeting with a profile avatar, today's summary, one card per space with
 * a progress ring, and a floating "new space" button. Pull down to refresh.
 */
export default function SpacesScreen() {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t, formatNumber } = useTranslation();
  const { session } = useSession();
  const profileName = useMyProfileName();
  const avatarUrl = useMyAvatarUrl();
  const name = greetingName(profileName, session?.user.user_metadata?.name as string | undefined);
  const { spaces, loading, error, reload } = useSpaces();
  const [refreshing, setRefreshing] = useState(false);
  const totals = homeTotals(spaces);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  function confirmSignOut() {
    Alert.alert(t('home.signOut'), t('home.signOutConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.leave'),
        style: 'destructive',
        onPress: async () => {
          const { error: signOutError } = await signOut();
          if (signOutError) Alert.alert(t('home.signOutFailed'), signOutError);
        },
      },
    ]);
  }

  const header = (
    <View style={styles.headerWrap}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <AppText variant="title" accessibilityRole="header" numberOfLines={1}>
            {name ? t('homeR4.hello', { name }) : t('homeR4.helloAnon')}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            {t('homeR4.subtitle')}
          </AppText>
        </View>
        <Pressable
          onPress={() => router.push('/profile' as Href)}
          accessibilityRole="button"
          accessibilityLabel={t('homeR4.profileA11y')}
          style={styles.profile}
        >
          <Avatar name={name ?? t('common.member')} uri={avatarUrl} size={44} />
        </Pressable>
      </View>

      {spaces.length > 0 ? (
        <Card variant="soft" style={styles.summary}>
          <ProgressRing
            progress={progressFraction(totals.done, totals.total)}
            size={56}
            strokeWidth={6}
            accessibilityLabel={t('homeR4.progressA11y', {
              done: totals.done,
              total: totals.total,
            })}
          >
            <Icon name="check" size={22} color="primaryText" />
          </ProgressRing>
          <View style={styles.headerText}>
            <AppText variant="label" color="textSecondary">
              {t('homeR4.summaryTitle')}
            </AppText>
            <AppText variant="heading">
              {totals.total === 0
                ? t('homeR4.summaryNone')
                : t('homeR4.summary', { done: totals.done, total: totals.total })}
            </AppText>
          </View>
          {totals.bestStreak > 0 ? (
            <View style={[styles.streak, { backgroundColor: theme.streakSoft }]}>
              <Icon name="fire" size={18} color="streak" />
              <AppText variant="label" color="streak">
                {formatNumber(totals.bestStreak)}
              </AppText>
            </View>
          ) : null}
        </Card>
      ) : null}

      {error && spaces.length > 0 ? (
        <Banner tone="error" message={`${t('homeR4.loadFailed')}: ${error}`} />
      ) : null}

      {spaces.length > 0 ? (
        <AppText variant="heading" style={styles.sectionTitle}>
          {t('homeR4.sectionTitle')}
        </AppText>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.background, paddingTop: insets.top }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <FlatList
        data={loading ? [] : spaces}
        keyExtractor={(space) => space.id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 120 }]}
        ItemSeparatorComponent={Separator}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={[theme.primary]}
            progressBackgroundColor={theme.surface}
          />
        }
        ListHeaderComponent={header}
        ListEmptyComponent={
          loading ? (
            <View
              style={styles.skeletons}
              accessible
              accessibilityLabel={t('homeR4.loading')}
              accessibilityLiveRegion="polite"
            >
              <SkeletonCard />
              <SkeletonCard />
            </View>
          ) : error ? (
            <EmptyState
              icon="cloud-off-outline"
              title={t('polish.spacesLoadFailed')}
              message={`${t('polish.loadFailedHint')} (${error})`}
              actionLabel={t('common.retry')}
              onAction={reload}
            />
          ) : (
            <EmptyState
              icon="account-group-outline"
              title={t('homeR4.emptyTitle')}
              message={t('homeR4.emptyMessage')}
              actionLabel={t('homeR4.emptyCreate')}
              onAction={() => router.push('/spaces/new' as Href)}
            />
          )
        }
        ListFooterComponent={
          <View style={styles.footer}>
            {!loading && !error && spaces.length === 0 ? (
              <Button
                title={t('homeR4.emptyJoin')}
                variant="ghost"
                onPress={() => router.push('/spaces/join' as Href)}
              />
            ) : null}
            <Button title={t('home.signOut')} variant="ghost" onPress={confirmSignOut} />
          </View>
        }
        renderItem={({ item }) => (
          <SpaceCard
            space={item}
            onOpen={() => router.push(`/spaces/${item.id}` as Href)}
            onInvite={() => router.push(`/spaces/${item.id}/invite` as Href)}
          />
        )}
      />

      {!loading && spaces.length > 0 ? (
        <View
          style={[styles.fab, { bottom: insets.bottom + Spacing.three }]}
          pointerEvents="box-none"
        >
          <Button
            title={t('homeR4.fabJoin')}
            icon="key-variant"
            variant="secondary"
            size="lg"
            onPress={() => router.push('/spaces/join' as Href)}
          />
          <Button
            title={t('homeR4.fabCreate')}
            icon="plus"
            size="lg"
            onPress={() => router.push('/spaces/new' as Href)}
          />
        </View>
      ) : null}
    </View>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

function SkeletonCard() {
  return (
    <Card variant="outlined" style={styles.skeletonCard}>
      <Skeleton width={68} height={68} radius={34} />
      <View style={styles.headerText}>
        <Skeleton width="60%" height={20} />
        <Skeleton width="40%" height={14} />
        <Skeleton width="50%" height={14} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { paddingHorizontal: Spacing.three },
  headerWrap: { gap: Spacing.three, paddingTop: Spacing.three, paddingBottom: Spacing.three },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  headerText: { flex: 1, gap: Spacing.half },
  profile: {
    width: MinTarget,
    height: MinTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summary: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: 999,
  },
  sectionTitle: { marginTop: Spacing.one },
  separator: { height: Spacing.three },
  skeletons: { gap: Spacing.three },
  skeletonCard: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  footer: { alignItems: 'center', marginTop: Spacing.three },
  fab: {
    position: 'absolute',
    start: Spacing.three,
    end: Spacing.three,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
});
