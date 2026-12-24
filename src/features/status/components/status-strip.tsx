import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Dialog, Icon } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { ReactionPicker } from '@/features/reactions/components/reaction-picker';
import { useReactions } from '@/features/reactions/use-reactions';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { toLocalDateString } from '@/lib/date';

import { describeStatus } from '../describe';
import { checkedIn, showing } from '../logic';
import { useStatuses } from '../use-statuses';
import { MoodSheet } from './mood-sheet';

/**
 * Both partners' status side by side, at the top of the room and of the couple's space. The
 * latest one comes first (it is "the mood"). Tapping mine opens the picker, tapping theirs
 * offers reactions to it (MA3-10).
 */
export function StatusStrip({
  spaceId,
  partnerId,
  partnerName,
}: {
  spaceId: string;
  partnerId: string | undefined;
  partnerName: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { rows, now, userId, loaded } = useStatuses(spaceId);
  const [open, setOpen] = useState(false);
  const [reacting, setReacting] = useState(false);
  const reactions = useReactions(spaceId);

  if (!loaded) return null;

  const active = showing(rows, now);
  const mine = active.find((s) => s.user_id === userId);
  const theirs = active.find((s) => s.user_id === partnerId);
  // What my partner put on my status, and what I put on theirs.
  const onMine = mine ? reactions.of({ type: 'status', id: mine.id }).theirs : null;
  const onTheirs = theirs ? reactions.of({ type: 'status', id: theirs.id }).mine : null;

  const myText = mine
    ? describeStatus(mine, t)
    : {
        emoji: '',
        label: t(checkedIn(rows, userId, toLocalDateString()) ? 'mood.add' : 'mood.prompt'),
      };

  const myChip = (
    <Pressable
      key="mine"
      accessibilityRole="button"
      accessibilityLabel={
        onMine
          ? `${t('mood.a11yMine', { status: myText.label })}. ${t('reaction.a11yTheirs', { name: partnerName, emoji: onMine })}`
          : t('mood.a11yMine', { status: myText.label })
      }
      onPress={() => setOpen(true)}
      style={[styles.chip, { backgroundColor: theme.coupleSoft, borderColor: theme.couple }]}
    >
      {mine ? (
        <AppText variant="body">{myText.emoji}</AppText>
      ) : (
        <Icon name="plus" size={18} color="coupleText" />
      )}
      <AppText variant="label" color="coupleText" numberOfLines={1} style={styles.text}>
        {myText.label}
      </AppText>
      {onMine ? <AppText variant="body">{onMine}</AppText> : null}
    </Pressable>
  );

  const theirText = theirs ? describeStatus(theirs, t) : null;
  const theirChip =
    partnerId && theirText ? (
      <Pressable
        key="theirs"
        accessibilityRole="button"
        accessibilityLabel={t('mood.a11yTheirs', { name: partnerName, status: theirText.label })}
        accessibilityHint={t('reaction.hintStatus')}
        onPress={() => setReacting(true)}
        style={[styles.chip, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        <AppText variant="body">{theirText.emoji}</AppText>
        <AppText variant="label" numberOfLines={1} style={styles.text}>
          {t('mood.of', { name: partnerName, status: theirText.label })}
        </AppText>
        {onTheirs ? <AppText variant="body">{onTheirs}</AppText> : null}
      </Pressable>
    ) : null;

  const partnerFirst = theirChip && active[0]?.user_id === partnerId;

  return (
    <View style={styles.row}>
      {partnerFirst ? [theirChip, myChip] : [myChip, theirChip]}
      <MoodSheet
        visible={open}
        spaceId={spaceId}
        userId={userId}
        rows={rows}
        now={now}
        canSend={!!partnerId}
        onDismiss={() => setOpen(false)}
      />
      {theirs && theirText ? (
        <Dialog
          visible={reacting}
          title={t('mood.of', { name: partnerName, status: theirText.label })}
          actions={[
            { label: t('common.cancel'), variant: 'ghost', onPress: () => setReacting(false) },
          ]}
          onDismiss={() => setReacting(false)}
        >
          <ReactionPicker
            mine={onTheirs}
            onPick={(emoji) => {
              setReacting(false);
              reactions.toggle({ type: 'status', id: theirs.id }, emoji);
            }}
          />
        </Dialog>
      ) : null}
      <Dialog
        visible={reactions.error !== null}
        title={t('room.actionFailed')}
        message={reactions.error ?? undefined}
        actions={[{ label: t('room.ok'), onPress: reactions.clearError }]}
        onDismiss={reactions.clearError}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: MinTarget,
    maxWidth: '100%',
    paddingHorizontal: Spacing.snug,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  text: { flexShrink: 1 },
});
