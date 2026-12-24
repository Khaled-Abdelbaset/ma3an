import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { AppText, Card, EmptyState, Icon, Skeleton } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { markScheduledSeen } from '../api';
import { arrivalStatus, describeMoment, seenUpTo } from '../logic';
import { useDelivered } from '../use-delivered';

const STATUS = {
  sent: { icon: 'check', color: 'textSecondary', label: 'later.status.sent' },
  delivered: { icon: 'check-all', color: 'coupleText', label: 'later.status.delivered' },
  seen: { icon: 'check-all', color: 'seen', label: 'later.status.seen' },
} as const;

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
  const theme = useTheme();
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
      {rows.map((m) => {
        const status = STATUS[arrivalStatus(m)];
        return (
          <Card key={m.id}>
            <View style={styles.card}>
              <AppText numberOfLines={3}>{m.body}</AppText>
              <AppText variant="caption" color="textSecondary">
                {t('later.arrived', { moment: describeMoment(new Date(m.delivered_at)) })}
              </AppText>
              {tab === 'sent' ? (
                <View style={[styles.status, { borderColor: theme[status.color] }]}>
                  <Icon name={status.icon} size={16} color={status.color} />
                  <AppText variant="label" color={status.color}>
                    {t(status.label)}
                  </AppText>
                </View>
              ) : null}
            </View>
          </Card>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.one },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderWidth: 1,
    borderRadius: Radius.pill,
  },
});
