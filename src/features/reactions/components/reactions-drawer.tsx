import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Avatar, BottomSheet, Icon } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { NO_REACTIONS, tally, type TargetReactions } from '../logic';

type Person = { name: string; avatar: string | null | undefined };

/**
 * Who reacted to a message with what (V10-9). Only here is my reaction taken back, by tapping my
 * own row. Closes by itself once nothing is left.
 */
export function ReactionsDrawer({
  visible,
  reactions,
  me,
  partner,
  onRemove,
  onAdd,
  onClose,
}: {
  visible: boolean;
  reactions: TargetReactions;
  me: Person;
  partner: Person;
  onRemove: (emoji: string) => void;
  /** The "+": pick another. */
  onAdd: () => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  /** Only the rows with this emoji; null shows everyone. */
  const [only, setOnly] = useState<string | null>(null);
  // What was there stays drawn while the sheet slides away.
  const [last, setLast] = useState(NO_REACTIONS);
  const open = visible && tally(reactions).total > 0;
  if (open && (last.mine !== reactions.mine || last.theirs !== reactions.theirs))
    setLast(reactions);
  if (!visible && only !== null) setOnly(null);

  const shown = open ? reactions : last;
  const { total, emojis } = tally(shown);
  const picked = emojis.some((e) => e.emoji === only) ? only : null;
  const rows = [
    { key: 'mine', person: me, emoji: shown.mine, name: t('reply.you') },
    { key: 'theirs', person: partner, emoji: shown.theirs, name: partner.name },
  ].filter((row) => row.emoji !== null && (picked === null || row.emoji === picked));
  const title = t('reaction.count', { count: total });

  return (
    <BottomSheet visible={open} onDismiss={onClose} accessibilityLabel={title}>
      <AppText variant="bodyStrong">{title}</AppText>
      <View style={styles.filters}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('reaction.more')}
          onPress={onAdd}
          style={[styles.filter, { backgroundColor: theme.pill }]}
        >
          <Icon name="emoticon-plus-outline" size={22} color="textSecondary" />
        </Pressable>
        {emojis.map(({ emoji, count }) => (
          <Pressable
            key={emoji}
            accessibilityRole="button"
            accessibilityState={{ selected: picked === emoji }}
            onPress={() => setOnly(picked === emoji ? null : emoji)}
            style={[
              styles.filter,
              { backgroundColor: picked === emoji ? theme.blush : theme.pill },
            ]}
          >
            <AppText>{`${emoji} ${t('reaction.number', { count })}`}</AppText>
          </Pressable>
        ))}
      </View>
      {rows.map((row) => {
        const mine = row.key === 'mine';
        return (
          <Pressable
            key={row.key}
            disabled={!mine}
            accessibilityRole={mine ? 'button' : 'text'}
            accessibilityLabel={
              mine
                ? t('reaction.remove', { emoji: row.emoji! })
                : t('reaction.a11yTheirs', { name: row.name, emoji: row.emoji! })
            }
            onPress={() => onRemove(row.emoji!)}
            style={styles.person}
          >
            <Avatar name={row.person.name} uri={row.person.avatar} size={40} />
            <View style={styles.who}>
              <AppText numberOfLines={1}>{row.name}</AppText>
              {mine ? (
                <AppText variant="caption" color="textSecondary">
                  {t('reaction.tapToRemove')}
                </AppText>
              ) : null}
            </View>
            <AppText style={styles.emoji}>{row.emoji}</AppText>
          </Pressable>
        );
      })}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  filter: {
    minHeight: MinTarget,
    minWidth: MinTarget + Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  person: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: MinTarget },
  who: { flex: 1 },
  emoji: { fontSize: 24, lineHeight: 32 },
});
