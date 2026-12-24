import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText, Dialog, Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { ReactionPicker } from '@/features/reactions/components/reaction-picker';
import type { useReactions } from '@/features/reactions/use-reactions';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { describeStatus, type Described } from '../describe';
import { currentOf, statusFace } from '../logic';
import { useStatuses } from '../use-statuses';
import { MoodSheet } from './mood-sheet';

export type StatusPalette = {
  fill: string;
  line: string;
  text: string;
  muted: string;
  accent: string;
  /** Behind the words, when they float over a drawing. */
  halo?: string;
};

/** Circle and column sizes. Compact fits inside a header bar. */
const SIZES = {
  regular: { circle: 56, column: 88, emoji: 26, emojiLine: 34, text: 12, line: 18 },
  compact: { circle: 32, column: 64, emoji: 17, emojiLine: 24, text: 11, line: 15 },
} as const;

type Size = (typeof SIZES)[keyof typeof SIZES];

/** Emoji in the circle, the status name under it, and whose it is under that. */
function Face({
  status,
  whose,
  empty,
  mine,
  size,
  palette,
  reaction,
}: {
  /** What the other one of us reacted with, shown on the circle's corner. */
  reaction?: string | null;
  status: Described | null;
  whose: string;
  /** The line under an empty circle. */
  empty: string;
  mine: boolean;
  size: Size;
  palette: StatusPalette;
}) {
  const face = statusFace(status);
  const halo = palette.halo
    ? {
        textShadowColor: palette.halo,
        textShadowRadius: 4,
        textShadowOffset: { width: 0, height: 0 },
      }
    : null;
  const words = [styles.line, { fontSize: size.text, lineHeight: size.line }, halo];
  const below = face.kind === 'empty' ? empty : face.below;

  return (
    <>
      <View
        style={[
          styles.circle,
          {
            width: size.circle,
            height: size.circle,
            borderRadius: size.circle / 2,
            backgroundColor: palette.fill,
            borderColor: mine ? palette.accent : palette.line,
            borderStyle: face.kind === 'empty' ? 'dashed' : 'solid',
          },
        ]}
      >
        {face.kind === 'emoji' ? (
          <AppText
            // The circle does not grow with the phone's font size.
            allowFontScaling={false}
            style={{ fontSize: size.emoji, lineHeight: size.emojiLine }}
          >
            {face.circle}
          </AppText>
        ) : face.kind === 'words' ? (
          <AppText
            allowFontScaling={false}
            numberOfLines={2}
            adjustsFontSizeToFit
            style={[styles.inside, { color: palette.text }]}
          >
            {face.circle}
          </AppText>
        ) : mine ? (
          <Icon name="plus" size={size.emoji} color={palette.accent} />
        ) : null}
        {reaction ? (
          <View style={styles.reaction}>
            <AppText allowFontScaling={false} style={styles.reactionEmoji}>
              {reaction}
            </AppText>
          </View>
        ) : null}
      </View>
      {below ? (
        <AppText
          variant="label"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
          style={[words, { color: mine && face.kind === 'empty' ? palette.accent : palette.text }]}
        >
          {below}
        </AppText>
      ) : null}
      <AppText variant="caption" numberOfLines={1} style={[words, { color: palette.muted }]}>
        {whose}
      </AppText>
    </>
  );
}

/**
 * MA3-322: each partner's status as a circle, the partner's at the start edge and mine at the
 * end edge (they swap sides in Arabic), so neither reads as the other's. `children` sit between
 * them. Tapping mine opens the picker. Only the circles themselves take touches, so whatever
 * lies under the row (the board) stays usable.
 */
export function StatusCircles({
  spaceId,
  partnerId,
  partnerName,
  compact = false,
  palette,
  style,
  children,
  reactions,
}: {
  /** Given where statuses take reactions (the chat): tapping the partner's circle offers them. */
  reactions?: ReturnType<typeof useReactions>;
  /** Null when there are no statuses to show: only `children` are drawn. */
  spaceId: string | null;
  partnerId: string | undefined;
  partnerName: string;
  compact?: boolean;
  /** The theme's colours unless given. */
  palette?: StatusPalette;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { rows, now, userId, loaded } = useStatuses(spaceId);
  const [open, setOpen] = useState(false);

  const size = compact ? SIZES.compact : SIZES.regular;
  const colors = palette ?? {
    fill: theme.surface,
    line: theme.border,
    text: theme.text,
    muted: theme.textSecondary,
    accent: theme.couple,
  };
  const column = [styles.column, { width: size.column }];

  const statusOf = (id: string) => {
    const current = currentOf(rows, id, now);
    return current ? describeStatus(current, t) : null;
  };
  const theirs = partnerId ? statusOf(partnerId) : null;
  const mine = statusOf(userId);
  const [reacting, setReacting] = useState(false);
  const statusId = (id: string) => currentOf(rows, id, now)?.id;
  const theirId = partnerId ? statusId(partnerId) : undefined;
  const myId = statusId(userId);
  // What my partner put on my status, and what I put on theirs.
  const onMine = myId ? (reactions?.of({ type: 'status', id: myId }).theirs ?? null) : null;
  const onTheirs = theirId ? (reactions?.of({ type: 'status', id: theirId }).mine ?? null) : null;
  const reactable = !!reactions && !!theirId;
  const none = t('mood.none');
  const setMine = t('mood.setMine');

  return (
    <View pointerEvents="box-none" style={[styles.row, style]}>
      {!spaceId || !partnerId ? null : loaded ? (
        // Only a button where reactions are offered; otherwise touches pass through.
        <Pressable
          pointerEvents={reactable ? 'auto' : 'none'}
          disabled={!reactable}
          accessible
          accessibilityLabel={t('mood.a11yTheirs', {
            name: partnerName,
            status: theirs?.label ?? none,
          })}
          accessibilityHint={reactable ? t('reaction.hintStatus') : undefined}
          onPress={() => setReacting(true)}
          style={column}
        >
          <Face
            status={theirs}
            whose={partnerName}
            empty={none}
            mine={false}
            size={size}
            palette={colors}
            reaction={onTheirs}
          />
        </Pressable>
      ) : (
        <View pointerEvents="none" style={column} />
      )}

      <View pointerEvents="box-none" style={styles.middle}>
        {children}
      </View>

      {!spaceId ? null : loaded ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('mood.a11yMine', { status: mine?.label ?? setMine })}
          onPress={() => setOpen(true)}
          style={({ pressed }) => [column, pressed && styles.pressed]}
        >
          <Face
            status={mine}
            whose={t('mood.you')}
            empty={setMine}
            mine
            size={size}
            palette={colors}
            reaction={onMine}
          />
        </Pressable>
      ) : (
        <View pointerEvents="none" style={column} />
      )}

      {spaceId ? (
        <MoodSheet
          visible={open}
          spaceId={spaceId}
          userId={userId}
          rows={rows}
          now={now}
          canSend={!!partnerId}
          onDismiss={() => setOpen(false)}
        />
      ) : null}
      {reactions && theirId ? (
        <Dialog
          visible={reacting}
          title={`${partnerName} · ${theirs?.label ?? none}`}
          actions={[
            { label: t('common.cancel'), variant: 'ghost', onPress: () => setReacting(false) },
          ]}
          onDismiss={() => setReacting(false)}
        >
          <ReactionPicker
            mine={onTheirs}
            onPick={(emoji) => {
              setReacting(false);
              reactions.toggle({ type: 'status', id: theirId }, emoji);
            }}
          />
        </Dialog>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.one },
  column: { alignItems: 'center' },
  middle: { flex: 1, alignItems: 'center' },
  circle: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  inside: { fontSize: 9, lineHeight: 12, textAlign: 'center', paddingHorizontal: Spacing.half },
  line: { alignSelf: 'stretch', textAlign: 'center' },
  pressed: { opacity: 0.7 },
  reaction: { position: 'absolute', bottom: -4, end: -6 },
  reactionEmoji: { fontSize: 13, lineHeight: 18 },
});
