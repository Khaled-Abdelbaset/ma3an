import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { toLocalDateString } from '@/lib/date';

import { describeStatus } from '../describe';
import { checkedIn, showing } from '../logic';
import { useStatuses } from '../use-statuses';
import { MoodSheet } from './mood-sheet';

/**
 * Both partners' status side by side, at the top of the room and of the couple's space. The
 * latest one comes first (it is "the mood"). Tapping mine opens the picker.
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

  if (!loaded) return null;

  const active = showing(rows, now);
  const mine = active.find((s) => s.user_id === userId);
  const theirs = active.find((s) => s.user_id === partnerId);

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
      accessibilityLabel={t('mood.a11yMine', { status: myText.label })}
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
    </Pressable>
  );

  const theirText = theirs ? describeStatus(theirs, t) : null;
  const theirChip =
    partnerId && theirText ? (
      <View
        key="theirs"
        accessible
        accessibilityLabel={t('mood.a11yTheirs', { name: partnerName, status: theirText.label })}
        style={[styles.chip, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        <AppText variant="body">{theirText.emoji}</AppText>
        <AppText variant="label" numberOfLines={1} style={styles.text}>
          {t('mood.of', { name: partnerName, status: theirText.label })}
        </AppText>
      </View>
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
