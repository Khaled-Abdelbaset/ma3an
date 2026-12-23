import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';

import { Button, EmptyState } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { isRoomRoute } from '../logic';
import { useLockState } from '../use-lock-state';
import {
  appWentToBackground,
  enterRoomScreen,
  isUnlocked,
  subscribeToVisit,
  unlockRoom,
} from '../visit';
import { LockScreen } from './lock-screen';

/**
 * Shows a Room screen only when its lock is answered for this visit. The screen is not mounted
 * otherwise, so nothing in it loads, shows or is marked as read behind the question.
 */
export function RoomLockGate({ spaceId, children }: { spaceId: string; children: ReactNode }) {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const userId = useSession().session?.user.id ?? '';
  const open = useSyncExternalStore(subscribeToVisit, () => isUnlocked(userId, spaceId));
  const state = useLockState(spaceId, !open);

  // Which Room screen is in front, and whether the app is: the two ways a visit ends.
  useFocusEffect(useCallback(() => enterRoomScreen(), []));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'background') appWentToBackground();
    });
    return () => sub.remove();
  }, []);

  if (open) return children;

  const data = state.isFetchedAfterMount ? state.data : undefined;
  // Not a Room at all: the screen itself sends those away.
  if (data?.hasLock === false || state.error?.code.includes('not_couple')) return children;

  if (data) {
    return (
      <LockScreen
        spaceId={spaceId}
        state={data}
        receivedAt={state.dataUpdatedAt}
        onUnlocked={() => unlockRoom(userId, spaceId)}
        onChanged={() => void state.refetch()}
      />
    );
  }

  return (
    <View style={[styles.center, { backgroundColor: theme.background }]}>
      {state.isError ? (
        <>
          <EmptyState
            icon="lock-outline"
            title={t('roomLock.loadFailed')}
            message={state.error.message}
            actionLabel={t('common.retry')}
            onAction={() => void state.refetch()}
          />
          <Button title={t('common.back')} variant="ghost" onPress={() => router.back()} />
        </>
      ) : (
        <ActivityIndicator color={theme.primary} accessibilityLabel={t('polish.loading')} />
      )}
    </View>
  );
}

type ScreenLayoutProps = {
  route: { name: string; params?: object };
  children: React.ReactElement;
};

/** `screenLayout` of the signed-in stack: one place that every Room route passes through. */
export function roomScreenLayout({ route, children }: ScreenLayoutProps) {
  if (!isRoomRoute(route.name)) return children;
  const { id } = (route.params ?? {}) as { id?: string };
  if (!id) return children;
  return (
    <RoomLockGate key={id} spaceId={id}>
      {children}
    </RoomLockGate>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', padding: Spacing.three },
});
