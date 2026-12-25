import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { AppText, EmptyState, Skeleton } from '@/components/ui';
import { Radius } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import { markScheduledSeen } from '../api';
import { arrivalStatus, describeMoment, seenUpTo } from '../logic';
import { useDelivered } from '../use-delivered';
import { StatusCard } from './status-card';

/**
 * The Received tab is where a scheduled message is seen (never the chat): while it is on screen
 * and the app is in front, the server is told up to the newest one shown.
 */
function useMarkSeen(spaceId: string, upTo: string | null) {
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => setActive(next === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (focused && active && upTo) void markScheduledSeen(spaceId, upTo);
  }, [focused, active, upTo, spaceId]);
}

/** MS7: scheduled messages that have arrived: the ones I sent, or the ones sent to me. */
export function DeliveredList({
  spaceId,
  tab,
  partnerName,
}: {
  spaceId: string;
  tab: 'sent' | 'received';
  partnerName: string;
}) {
  const { t } = useTranslation();
  const { userId, list, loading, error, reload } = useDelivered(spaceId);
  useMarkSeen(spaceId, tab === 'received' && list ? seenUpTo(list, userId) : null);

  if (loading) return <Skeleton height={96} radius={Radius.lg} />;
  if (!list)
    return (
      <EmptyState
        icon="cloud-off-outline"
        title={t('room.loadFailed')}
        message={error ?? undefined}
        actionLabel={t('common.retry')}
        onAction={reload}
      />
    );

  const rows = list.filter((m) => (m.sender_id === userId) === (tab === 'sent'));
  if (rows.length === 0)
    return (
      <EmptyState
        icon="email-heart-outline"
        title={t(tab === 'sent' ? 'later.sentEmpty' : 'later.receivedEmpty')}
      />
    );

  return (
    <>
      {tab === 'sent' ? (
        <AppText variant="caption" color="textSecondary">
          {t('later.seenHint', { name: partnerName })}
        </AppText>
      ) : null}
      {rows.map((m) => (
        <StatusCard key={m.id} status={tab === 'sent' ? arrivalStatus(m) : undefined}>
          <AppText numberOfLines={3}>{m.body ?? t('room.gone')}</AppText>
          <AppText variant="caption" color="textSecondary">
            {t('later.arrived', { moment: describeMoment(new Date(m.delivered_at)) })}
          </AppText>
        </StatusCard>
      ))}
    </>
  );
}
