import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { MinTarget, Spacing, hitSlopFor } from '@/constants/theme';
import { describeStatus } from '@/features/status/describe';
import { MoodSheet } from '@/features/status/components/mood-sheet';
import { checkedIn, showing } from '@/features/status/logic';
import { useStatuses } from '@/features/status/use-statuses';
import { useTranslation } from '@/i18n';
import { toLocalDateString } from '@/lib/date';

import { BOARD } from '../palette';
import { BoardButton } from './board-button';

const MOOD_LINE = 24;

/** Both moods on one line under the nickname. Tapping mine opens the picker. */
function Moods({
  spaceId,
  partnerId,
  partnerName,
}: {
  spaceId: string;
  partnerId: string | undefined;
  partnerName: string;
}) {
  const { t } = useTranslation();
  const { rows, now, userId, loaded } = useStatuses(spaceId);
  const [open, setOpen] = useState(false);

  if (!loaded) return <View style={styles.moods} />;

  const active = showing(rows, now);
  const mine = active.find((s) => s.user_id === userId);
  const theirs = active.find((s) => s.user_id === partnerId);
  const myStatus = mine ? describeStatus(mine, t) : null;
  const theirStatus = theirs ? describeStatus(theirs, t) : null;
  const myText = myStatus
    ? t('board.myMood', { status: `${myStatus.emoji} ${myStatus.label}` })
    : t(checkedIn(rows, userId, toLocalDateString()) ? 'mood.add' : 'mood.prompt');

  return (
    <View style={styles.moods}>
      {theirStatus ? (
        <AppText
          variant="caption"
          numberOfLines={1}
          accessibilityLabel={t('mood.a11yTheirs', {
            name: partnerName,
            status: theirStatus.label,
          })}
          style={[styles.theirs, styles.shrink]}
        >
          {`${theirStatus.emoji} ${theirStatus.label}  ·`}
        </AppText>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('mood.a11yMine', { status: myStatus?.label ?? myText })}
        hitSlop={hitSlopFor(MOOD_LINE)}
        onPress={() => setOpen(true)}
        style={styles.shrink}
      >
        <AppText variant="caption" numberOfLines={1} style={styles.mine}>
          {myText}
        </AppText>
      </Pressable>
      <MoodSheet
        visible={open}
        spaceId={spaceId}
        userId={userId}
        rows={rows}
        now={now}
        canSend={!!partnerId}
        onDismiss={() => setOpen(false)}
      />
    </View>
  );
}

/** Back, the partner's nickname with both moods under it, then Dates, Chat and Settings. */
export function BoardHeader({
  spaceId,
  ready,
  partnerId,
  partnerName,
  onBack,
  onDates,
  onChat,
  onSettings,
}: {
  spaceId: string;
  /** The space is known, so its moods can be asked for. */
  ready: boolean;
  partnerId: string | undefined;
  partnerName: string;
  onBack: () => void;
  onDates: () => void;
  onChat: () => void;
  onSettings: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.bar}>
      <BoardButton icon="arrow-left" label={t('common.back')} onPress={onBack} />
      <View style={styles.title}>
        <AppText variant="heading" accessibilityRole="header" numberOfLines={1} style={styles.name}>
          {partnerId ? partnerName : t('room.title')}
        </AppText>
        {ready ? <Moods spaceId={spaceId} partnerId={partnerId} partnerName={partnerName} /> : null}
      </View>
      <BoardButton
        icon="calendar-heart"
        label={t('dates.title')}
        onPress={onDates}
        style={styles.round}
      />
      <BoardButton
        icon="chat-outline"
        label={t('board.chat')}
        onPress={onChat}
        style={styles.round}
      />
      <BoardButton
        icon="cog-outline"
        label={t('board.settings')}
        onPress={onSettings}
        style={styles.round}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingBottom: Spacing.two,
  },
  title: { flex: 1 },
  name: { color: BOARD.text },
  moods: { flexDirection: 'row', gap: Spacing.one, minHeight: MOOD_LINE },
  theirs: { color: BOARD.muted },
  mine: { color: BOARD.accent },
  shrink: { flexShrink: 1 },
  round: { backgroundColor: BOARD.panel, width: MinTarget },
});
