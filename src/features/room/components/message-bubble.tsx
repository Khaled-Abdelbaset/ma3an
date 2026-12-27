import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { SOFT_RADIUS } from '@/components/ui/soft';
import { MinTarget, Spacing, hitSlopFor } from '@/constants/theme';
import { emojiOnly } from '@/features/reactions/emoji';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';
import { formatClockTime } from '@/lib/date';

import { LinkedText } from '../links/components/linked-text';
import { LinkPreviewCard } from '../links/components/link-preview-card';
import type { ThreadItem } from '../logic';
import { MediaMessage } from '../media/components/media-message';
import { Stamp } from './stamp';
import { StickerMessage } from './sticker-message';
import { WaitingNote } from './waiting-note';

type Props = {
  item: Extract<ThreadItem, { type: 'message' }>;
  partnerName: string;
  /** I starred it: a star beside the time. */
  starred?: boolean;
  onRetry: (clientId: string) => void;
  onDiscard: (clientId: string) => void;
  /** A long press on a message the server has: the delete and unsend choices. */
  onLongPress: (messageId: string) => void;
};

/**
 * One message. Mine sit at the end of the line, my partner's at the start, so the two sides
 * mirror with the language (docs/DESIGN.md section 9). A failed message is retried by tapping it.
 * Nothing moves on its own, so there is nothing to switch off for reduced motion.
 */
export const MessageBubble = memo(function MessageBubble({
  item,
  partnerName,
  starred = false,
  onRetry,
  onDiscard,
  onLongPress,
}: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  if (item.media) {
    return (
      <MediaMessage
        item={{ ...item, media: item.media }}
        partnerName={partnerName}
        starred={starred}
        onRetry={onRetry}
        onDiscard={onDiscard}
        onLongPress={onLongPress}
      />
    );
  }
  if (item.stickerId) {
    return (
      <StickerMessage
        item={{ ...item, stickerId: item.stickerId }}
        partnerName={partnerName}
        starred={starred}
        onRetry={onRetry}
        onDiscard={onDiscard}
        onLongPress={onLongPress}
      />
    );
  }
  const failed = item.tick === 'failed';
  const hold = item.id === null ? undefined : () => onLongPress(item.id as string);
  const time = formatClockTime(item.createdAt);
  const stamp = item.edited ? `${t('room.edited')} · ${time}` : time;
  const note = item.text === null;
  const text =
    item.text ??
    t(
      item.deleted
        ? 'room.deleted'
        : item.gone
          ? 'room.gone'
          : item.unreadable
            ? 'keys.unreadable'
            : 'room.unsupported',
    );
  const state = item.tick ? t(`room.tick.${item.tick}` as MessageKey) : '';
  const spoken = item.mine
    ? t('room.a11yMine', { text, time: stamp, state })
    : t('room.a11yTheirs', { name: partnerName, text, time: stamp });
  // The bubble is read as one, so the star has to be in its words.
  const label = starred ? `${spoken}. ${t('stars.marked')}` : spoken;
  // Only emojis: no bubble, shown large, the stamp on its own under them (V10-4).
  const emojis = note ? 0 : emojiOnly(text);

  return (
    <View style={[styles.row, item.mine ? styles.mine : styles.theirs]}>
      <Pressable
        disabled={!failed && item.id === null}
        onPress={failed ? () => onRetry(item.clientId) : undefined}
        onLongPress={hold}
        accessible
        accessibilityRole={failed ? 'button' : 'text'}
        accessibilityLabel={failed ? `${label}. ${t('room.tapToRetry')}` : label}
        accessibilityHint={item.id === null ? undefined : t('room.holdForOptions')}
        style={
          emojis
            ? styles.loose
            : [
                styles.bubble,
                { backgroundColor: item.mine ? theme.blush : theme.pill },
                failed && { backgroundColor: theme.errorSoft },
              ]
        }
      >
        {/* Not selectable: a long press opens the options, which include Copy. */}
        {emojis ? (
          <AppText style={emojis <= BIG_UP_TO ? styles.big : styles.several}>{text.trim()}</AppText>
        ) : note ? (
          <AppText color="textSecondary" style={styles.note}>
            {text}
          </AppText>
        ) : (
          <>
            <LinkPreviewCard preview={item.linkPreview} text={item.text} onLongPress={hold} />
            <LinkedText text={text} onLongPress={hold} />
          </>
        )}
        {emojis ? null : (
          <View style={styles.meta}>
            <Stamp time={stamp} tick={item.tick} starred={starred} />
          </View>
        )}
      </Pressable>
      {emojis ? (
        <Stamp time={stamp} tick={item.tick} starred={starred} chip={{ mine: item.mine }} />
      ) : null}
      {item.tick === 'waiting' ? (
        <WaitingNote reason={item.error} onCancel={() => onDiscard(item.clientId)} />
      ) : null}
      {failed ? (
        <View style={styles.failed}>
          <AppText variant="caption" color="error" style={styles.failedText}>
            {`${item.error ?? ''} ${t('room.tapToRetry')}`.trim()}
          </AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('room.discard')}
            hitSlop={hitSlopFor(MinTarget - Spacing.three)}
            onPress={() => onDiscard(item.clientId)}
          >
            <AppText variant="label" color="textSecondary">
              {t('common.delete')}
            </AppText>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
});

/** This many emojis or fewer are drawn very large. */
const BIG_UP_TO = 3;

const styles = StyleSheet.create({
  row: { paddingVertical: 3, gap: Spacing.half },
  mine: { alignItems: 'flex-end' },
  theirs: { alignItems: 'flex-start' },
  bubble: {
    maxWidth: '82%',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.snug - 2,
    borderRadius: SOFT_RADIUS,
    gap: Spacing.half,
  },
  note: { fontStyle: 'italic' },
  meta: { alignSelf: 'flex-end' },
  loose: { maxWidth: '82%' },
  big: { fontSize: 48, lineHeight: 60 },
  several: { fontSize: 28, lineHeight: 38 },
  failed: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, maxWidth: '82%' },
  failedText: { flexShrink: 1 },
});
