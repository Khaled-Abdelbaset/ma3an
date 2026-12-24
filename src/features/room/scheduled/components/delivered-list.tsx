import { StyleSheet, View } from 'react-native';

import { AppText, Card, EmptyState, Icon, Skeleton } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { tickOf } from '../../logic';
import { describeMoment } from '../logic';
import { useDelivered } from '../use-delivered';

const STATUS = {
  sent: { icon: 'check', color: 'textSecondary', label: 'later.status.sent' },
  delivered: { icon: 'check-all', color: 'coupleText', label: 'later.status.delivered' },
  read: { icon: 'check-all', color: 'seen', label: 'later.status.seen' },
} as const;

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
  const { userId, list, partnerReceipt, loading, error, reload } = useDelivered(spaceId);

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
        const status = STATUS[tickOf(m.created_at, partnerReceipt) as keyof typeof STATUS];
        return (
          <Card key={m.id}>
            <View style={styles.card}>
              <AppText numberOfLines={3}>{m.body}</AppText>
              <AppText variant="caption" color="textSecondary">
                {t('later.arrived', { moment: describeMoment(new Date(m.created_at)) })}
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
