import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { SOFT_RADIUS } from '@/components/ui/soft';
import { Radius, Sizes, Spacing, hitSlopFor } from '@/constants/theme';
import { describeStatusMessage } from '@/features/status/describe';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';

import { useStickerName } from '../../stickers/use-sticker-name';
import type { Message } from '../../types';
import { quoteOf, type Quote } from '../logic';

const MEDIA_MARKS = { photo: '📷', voice: '🎤', sound: '🎵' } as const;

/** One line that says what a message is. */
export function useQuoteText(quote: Quote): string {
  const { t } = useTranslation();
  const sticker = useStickerName(quote.kind === 'sticker' ? quote.itemId : '');
  switch (quote.kind) {
    case 'text':
      return quote.text;
    case 'sticker':
      return t('reply.sticker', { name: sticker });
    case 'status': {
      const status = describeStatusMessage(quote, t);
      return `${status.emoji} ${status.label}`.trim();
    }
    case 'media':
      return `${MEDIA_MARKS[quote.media]} ${t(`media.kind.${quote.media}`)}`;
    case 'ping':
      return t(`ping.bubble.${quote.itemId}` as MessageKey);
    case 'deleted':
      return t('room.deleted');
    case 'unavailable':
      return t('reply.unavailable');
    default:
      return t('reply.message');
  }
}

type Props = {
  /** The quoted message, or undefined when it cannot be read. */
  message: Message | undefined;
  /** Who wrote it, already in words. */
  author: string;
  /** Goes to the quoted message. */
  onPress?: () => void;
  /** Shows a button that drops the reply: the bar above the composer. */
  onCancel?: () => void;
};

/** A quoted message: who, and the first line of what, beside a thin line of colour. */
export function QuotePreview({ message, author, onPress, onCancel }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const text = useQuoteText(quoteOf(message));
  return (
    <View
      style={[
        styles.box,
        onCancel
          ? [styles.bar, { backgroundColor: theme.pill }]
          : { backgroundColor: theme.surface },
      ]}
    >
      <View style={[styles.line, { backgroundColor: theme.couple }]} />
      <Pressable
        accessible
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityHint={onPress ? t('reply.jumpHint') : undefined}
        onPress={onPress}
        hitSlop={onPress ? Spacing.two : undefined}
        accessibilityLabel={t('reply.a11yQuote', { name: author, text })}
        style={[styles.words, onCancel && styles.wide]}
      >
        {message ? (
          <AppText variant="label" color="onBlush" numberOfLines={1}>
            {author}
          </AppText>
        ) : null}
        <AppText variant="caption" color="textSecondary" numberOfLines={onCancel ? 2 : 1}>
          {text}
        </AppText>
      </Pressable>
      {onCancel ? (
        // A bare cross: nothing behind it, not even while pressed.
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('reply.cancel')}
          hitSlop={hitSlopFor(Sizes.iconButton)}
          onPress={onCancel}
          style={({ pressed }) => [styles.close, pressed && styles.pressed]}
        >
          <Icon name="close" size={20} color="textSecondary" />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'stretch',
    maxWidth: '82%',
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.snug,
    paddingVertical: Spacing.one,
    gap: Spacing.two,
  },
  line: { width: 3, borderRadius: Radius.pill },
  words: { flexShrink: 1, justifyContent: 'center' },
  // Above the message bar: full width, so the close button sits at the far edge (the row mirrors
  // itself in Arabic).
  bar: {
    alignSelf: 'stretch',
    maxWidth: '100%',
    marginTop: Spacing.two,
    paddingVertical: Spacing.two,
    borderRadius: SOFT_RADIUS,
  },
  wide: { flex: 1 },
  close: {
    width: Sizes.iconButton,
    height: Sizes.iconButton,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.5 },
});
