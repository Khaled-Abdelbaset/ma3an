import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon, type IconName } from '@/components/ui';
import { MinTarget, Spacing, hitSlopFor } from '@/constants/theme';
import { useTranslation, type MessageKey } from '@/i18n';
import { formatClockTime } from '@/lib/date';

import type { ThreadItem } from '../logic';
import { useStickerName } from '../stickers/use-sticker-name';
import { StarMark } from './star-mark';
import { StickerArt } from './sticker-art';
import { WaitingNote } from './waiting-note';
import type { Tick } from '../types';

/** docs/STICKERS.md: about 140 to 160 dp in the chat. */
const SIZE = 148;

type Props = {
  item: Extract<ThreadItem, { type: 'message' }> & { stickerId: string };
  partnerName: string;
  starred: boolean;
  tickIcons: Record<Tick, IconName>;
  onRetry: (clientId: string) => void;
  onDiscard: (clientId: string) => void;
  /** Opens the delete and unsend choices (MA3-180). */
  onLongPress: (messageId: string) => void;
};

/** A sticker shows large, without a bubble, with the time and my tick under it. */
export const StickerMessage = memo(function StickerMessage({
  item,
  partnerName,
  starred,
  tickIcons,
  onRetry,
  onDiscard,
  onLongPress,
}: Props) {
  const { t } = useTranslation();
  const failed = item.tick === 'failed';
  const time = formatClockTime(item.createdAt);
  const text = useStickerName(item.stickerId);
  const state = item.tick ? t(`room.tick.${item.tick}` as MessageKey) : '';
  const label = item.mine
    ? t('room.a11yMine', { text, time, state })
    : t('room.a11yTheirs', { name: partnerName, text, time });

  return (
    <View style={[styles.row, item.mine ? styles.mine : styles.theirs]}>
      <Pressable
        disabled={!failed && item.id === null}
        onPress={failed ? () => onRetry(item.clientId) : undefined}
        onLongPress={item.id === null ? undefined : () => onLongPress(item.id as string)}
        accessibilityHint={item.id === null ? undefined : t('room.holdForOptions')}
        accessible
        accessibilityRole={failed ? 'button' : 'image'}
        accessibilityLabel={failed ? `${label}. ${t('room.tapToRetry')}` : label}
      >
        <StickerArt id={item.stickerId} size={SIZE} animate />
      </Pressable>
      <View style={styles.meta}>
        {starred ? <StarMark /> : null}
        <AppText variant="caption" color="textSecondary">
          {time}
        </AppText>
        {item.tick ? (
          <Icon
            name={tickIcons[item.tick]}
            size={16}
            color={failed ? 'error' : item.tick === 'read' ? 'seen' : 'textSecondary'}
          />
        ) : null}
      </View>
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
  row: { paddingVertical: 3, gap: Spacing.half },
  mine: { alignItems: 'flex-end' },
  theirs: { alignItems: 'flex-start' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  failed: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, maxWidth: '82%' },
  failedText: { flexShrink: 1 },
});
