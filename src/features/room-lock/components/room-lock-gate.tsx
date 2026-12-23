import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';

import { Button, EmptyState } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { isRoomRoute, isUnlockFresh } from '../logic';
import { lastUsed, loadLastUsed, markUsed, onUnlock, unlock } from '../unlock-store';
import { useLockState } from '../use-lock-state';
import { LockScreen } from './lock-screen';

/** How often an open Room checks whether it has been left unused. */
const IDLE_CHECK_MS = 10_000;

/**
 * Shows a Room screen only when its lock is answered, or when it has none. The screen is not
 * mounted otherwise, so nothing in it loads, shows or is marked as read behind the question.
 */
export function RoomLockGate({ spaceId, children }: { spaceId: string; children: ReactNode }) {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const userId = useSession().session?.user.id ?? '';
  /** Null while the saved time is being read. */
  const [open, setOpen] = useState<boolean | null>(null);
  const state = useLockState(spaceId, open === false);

  const check = useCallback(
    () => setOpen(isUnlockFresh(lastUsed(userId, spaceId), Date.now())),
    [userId, spaceId],
  );

  useEffect(() => {
    let active = true;
    loadLastUsed(userId, spaceId).then(() => {
      if (active) check();
    });
    return () => {
      active = false;
    };
  }, [userId, spaceId, check]);

  useEffect(() => onUnlock(check), [check]);

  useEffect(() => {
    if (!open) return;
    const timer = setInterval(check, IDLE_CHECK_MS);
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') check();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [open, check]);

  /** Every touch keeps an unlocked Room open; one after five idle minutes closes it. */
  function touched() {
    if (isUnlockFresh(lastUsed(userId, spaceId), Date.now())) markUsed(userId, spaceId);
    else check();
  }

  const data = open === false && state.isFetchedAfterMount ? state.data : undefined;
  // No lock, or not a Room at all (the screen itself sends those away).
  const noLock = data?.hasLock === false || !!state.error?.code.includes('not_couple');

  // One wrapper for both, so setting the first lock does not remount the screen.
  if (open || noLock) {
    return (
      <View style={styles.flex} onTouchStart={open ? touched : undefined}>
        {children}
      </View>
    );
  }

  if (data) {
    return (
      <LockScreen
        spaceId={spaceId}
        state={data}
        receivedAt={state.dataUpdatedAt}
        onUnlocked={() => unlock(userId, spaceId)}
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
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', padding: Spacing.three },
});
