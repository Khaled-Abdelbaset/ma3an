import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { AppText, EmptyState, Skeleton } from '@/components/ui';
import { Radius } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import { markScheduledSeen, type Arrival } from '../api';
import { arrivalStatus, describeMoment, seenUpTo } from '../logic';
import type { useDelivered } from '../use-delivered';
import { LetterCard } from './letter-card';
import type { Letter } from './letter-popup';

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

/** An arrived message as its pop-up shows it, sent by me or to me. */
export function useArrivalLetter(myId: string, partnerName: string) {
  const { t } = useTranslation();
  return (m: Arrival): Letter => {
    const mine = m.sender_id === myId;
    return {
      id: m.id,
      title: t(mine ? 'later.letter.to' : 'later.letter.from', { name: partnerName }),
      body: m.body ?? t('room.gone'),
      lines: [t('later.arrived', { moment: describeMoment(new Date(m.delivered_at)) })],
      status: mine ? arrivalStatus(m) : undefined,
    };
  };
}

/** MS7: scheduled messages that have arrived: the ones I sent, or the ones sent to me. */
export function DeliveredList({
  spaceId,
  tab,
  partnerName,
  delivered,
  onOpen,
}: {
  spaceId: string;
  tab: 'sent' | 'received';
  partnerName: string;
  delivered: ReturnType<typeof useDelivered>;
  onOpen: (letter: Letter) => void;
}) {
  const { t } = useTranslation();
  const { userId, list, loading, error, reload } = delivered;
  const toLetter = useArrivalLetter(userId, partnerName);
  useMarkSeen(spaceId, tab === 'received' && list ? seenUpTo(list, userId) : null);

  if (loading) return <Skeleton height={96} radius={Radius.xl} />;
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
        const letter = toLetter(m);
        return (
          <LetterCard
            key={m.id}
            body={letter.body}
            status={letter.status}
            read={tab === 'received' || letter.status === 'seen'}
            onOpen={() => onOpen(letter)}
          >
            {letter.lines.map((line) => (
              <AppText key={line} variant="caption" color="textSecondary">
                {line}
              </AppText>
            ))}
          </LetterCard>
        );
      })}
    </>
  );
}
