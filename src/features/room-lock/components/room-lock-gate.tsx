import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';

import { Button, EmptyState } from '@/components/ui';
import { SoftContext } from '@/components/ui/soft';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { isRoomRoute, isSoftRoute } from '../logic';
import { unlocks } from '../unlock';
import { useLockState } from '../use-lock-state';
import { LockScreen } from './lock-screen';

/**
 * Shows a Room screen only while its lock is answered (ROOM_PLAN §9). The screen is not mounted
 * otherwise, so nothing in it loads, shows or is marked as read behind the question.
 */
export function RoomLockGate({ spaceId, children }: { spaceId: string; children: ReactNode }) {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const userId = useSession().session?.user.id ?? '';
  const loaded = useSyncExternalStore(unlocks.subscribe, unlocks.isLoaded);
  const open = useSyncExternalStore(unlocks.subscribe, () => unlocks.isOpen(userId, spaceId));
  // Also read while open: it is how a lock changed on the other phone is noticed.
  const state = useLockState(spaceId, { poll: !open });
  const notMine = !!state.error?.code.includes('not_couple');

  useEffect(() => {
    void unlocks.load();
  }, []);

  useEffect(() => {
    if (!state.data?.hasLock || state.isPlaceholderData) return;
    unlocks.dropIfChanged(userId, spaceId, state.data, state.dataUpdatedAt);
  }, [userId, spaceId, state.data, state.dataUpdatedAt, state.isPlaceholderData]);

  useEffect(() => {
    if (notMine) unlocks.forget(userId, spaceId);
  }, [notMine, userId, spaceId]);

  // Nine o'clock can pass with the Room on screen, or while the app is away.
  useFocusEffect(useCallback(() => unlocks.expire(), []));
  useEffect(() => {
    const until = unlocks.openUntil(userId, spaceId);
    const timer = open && until ? setTimeout(() => unlocks.expire(), until - Date.now()) : null;
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') unlocks.expire();
    });
    return () => {
      if (timer) clearTimeout(timer);
      sub.remove();
    };
  }, [open, userId, spaceId]);

  if (open) return children;

  const data = state.isFetchedAfterMount ? state.data : undefined;
  // Not a Room at all: the screen itself sends those away.
  if (data?.hasLock === false || notMine) return children;

  if (data && loaded) {
    return (
      <LockScreen
        spaceId={spaceId}
        state={data}
        receivedAt={state.dataUpdatedAt}
        onUnlocked={(lock) => unlocks.unlock(userId, spaceId, lock)}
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
    <SoftContext.Provider value={isSoftRoute(route.name) ? 'rose' : null}>
      <RoomLockGate key={id} spaceId={id}>
        {children}
      </RoomLockGate>
    </SoftContext.Provider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', padding: Spacing.three },
});
