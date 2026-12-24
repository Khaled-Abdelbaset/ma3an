import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon, type IconName } from '@/components/ui';
import { MinTarget, Radius, Spacing, hitSlopFor } from '@/constants/theme';
import { describeStatusMessage } from '@/features/status/describe';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';
import { formatClockTime } from '@/lib/date';

import type { ThreadItem } from '../logic';
import { MediaMessage } from '../media/components/media-message';
import type { Tick } from '../types';
import { SecretBubble } from '@/features/secret/components/secret-bubble';
import { StickerMessage } from './sticker-message';
import { WaitingNote } from './waiting-note';

const TICK_ICONS: Record<Tick, IconName> = {
  sending: 'clock-outline',
  waiting: 'clock-outline',
  failed: 'alert-circle-outline',
  sent: 'check',
  delivered: 'check-all',
  read: 'check-all',
};

type Props = {
  item: Extract<ThreadItem, { type: 'message' }>;
  partnerName: string;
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
        tickIcons={TICK_ICONS}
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
        tickIcons={TICK_ICONS}
        onRetry={onRetry}
        onDiscard={onDiscard}
        onLongPress={onLongPress}
      />
    );
  }
  if (item.secret) {
    return (
      <SecretBubble
        item={{ ...item, secret: item.secret }}
        partnerName={partnerName}
        tickIcons={TICK_ICONS}
        onLongPress={onLongPress}
      />
    );
  }
  const failed = item.tick === 'failed';
  const time = formatClockTime(item.createdAt);
  const stamp = item.edited ? `${t('room.edited')} · ${time}` : time;
  // A status sticker (MA3-182): a big emoji with its words under it.
  const status = item.status ? describeStatusMessage(item.status, t) : null;
  const note = item.text === null && !status;
  const text = status?.label ?? item.text ?? t(item.deleted ? 'room.deleted' : 'room.unsupported');
  const state = item.tick ? t(`room.tick.${item.tick}` as MessageKey) : '';
  const label = item.mine
    ? t('room.a11yMine', { text, time: stamp, state })
    : t('room.a11yTheirs', { name: partnerName, text, time: stamp });

  return (
    <View style={[styles.row, item.mine ? styles.mine : styles.theirs]}>
      <Pressable
        disabled={!failed && item.id === null}
        onPress={failed ? () => onRetry(item.clientId) : undefined}
        onLongPress={item.id === null ? undefined : () => onLongPress(item.id as string)}
        accessible
        accessibilityRole={failed ? 'button' : 'text'}
        accessibilityLabel={failed ? `${label}. ${t('room.tapToRetry')}` : label}
        accessibilityHint={item.id === null ? undefined : t('room.holdForOptions')}
        style={[
          styles.bubble,
          { backgroundColor: item.mine ? theme.coupleSoft : theme.surfaceSoft },
          failed && { borderWidth: 1, borderColor: theme.error },
        ]}
      >
        {status ? <AppText style={styles.sticker}>{status.emoji}</AppText> : null}
        {/* Not selectable: a long press opens the options, which include Copy. */}
        <AppText
          color={note ? 'textSecondary' : 'text'}
          style={[note && styles.note, status && styles.stickerText]}
        >
          {text}
        </AppText>
        <View style={styles.meta}>
          <AppText variant="caption" color="textSecondary">
            {stamp}
          </AppText>
          {item.tick ? (
            <Icon
              name={TICK_ICONS[item.tick]}
              size={16}
              color={failed ? 'error' : item.tick === 'read' ? 'seen' : 'textSecondary'}
            />
          ) : null}
        </View>
      </Pressable>
      {item.tick === 'waiting' ? <WaitingNote onCancel={() => onDiscard(item.clientId)} /> : null}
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

const styles = StyleSheet.create({
  row: { paddingVertical: Spacing.half, gap: Spacing.half },
  mine: { alignItems: 'flex-end' },
  theirs: { alignItems: 'flex-start' },
  bubble: {
    maxWidth: '82%',
    paddingHorizontal: Spacing.snug,
    paddingVertical: Spacing.two,
    borderRadius: Radius.lg,
    gap: Spacing.half,
  },
  note: { fontStyle: 'italic' },
  sticker: { fontSize: 56, lineHeight: 72, textAlign: 'center' },
  stickerText: { textAlign: 'center' },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: Spacing.one,
  },
  failed: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, maxWidth: '82%' },
  failedText: { flexShrink: 1 },
});
