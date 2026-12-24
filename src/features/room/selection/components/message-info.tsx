import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, BottomSheet, Icon, type IconName } from '@/components/ui';
import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatClockTime, toLocalDateString } from '@/lib/date';

import { dayLabel } from '../../day-label';
import { useQuoteText } from '../../reply/components/quote-preview';
import { quoteOf } from '../../reply/logic';
import type { Message, Tick } from '../../types';

function Row({
  icon,
  color = 'textSecondary',
  title,
  value,
}: {
  icon: IconName;
  color?: ThemeColor;
  title: string;
  value?: string;
}) {
  return (
    <View accessible accessibilityLabel={value ? `${title}: ${value}` : title} style={styles.row}>
      <Icon name={icon} size={20} color={color} />
      <View style={styles.words}>
        <AppText variant="bodyStrong">{title}</AppText>
        {value ? (
          <AppText variant="caption" color="textSecondary">
            {value}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

function when(iso: string): string {
  return `${dayLabel(toLocalDateString(new Date(iso)))} · ${formatClockTime(iso)}`;
}

/**
 * About one of my messages. Only sending and editing have a time: the delivered and read marks are
 * a line up to which my partner has the messages, not the moment each arrived or was read. Seen is
 * shown only when their read receipts allow it, like the ticks.
 */
export function MessageInfo({
  message: open,
  tick: openTick,
  partnerName,
  onClose,
}: {
  /** Null when closed. */
  message: Message | null;
  tick: Tick | null;
  partnerName: string;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  // Kept while the sheet slides away, so it does not empty on the way down.
  const [last, setLast] = useState({ message: open, tick: openTick });
  if (open && (open !== last.message || openTick !== last.tick)) {
    setLast({ message: open, tick: openTick });
  }
  const { message, tick } = open ? { message: open, tick: openTick } : last;
  const text = useQuoteText(quoteOf(message ?? undefined));
  const seen = tick === 'read';
  const delivered = seen || tick === 'delivered';
  return (
    <BottomSheet
      visible={open !== null}
      onDismiss={onClose}
      accessibilityLabel={t('room.infoTitle')}
    >
      {message ? (
        <>
          {/* A little love letter: the words, then what happened to them. */}
          <View style={[styles.letter, { backgroundColor: theme.pill, borderColor: theme.couple }]}>
            <View style={styles.seal}>
              <Icon name="email-heart-outline" size={28} color="couple" />
              <AppText variant="heading" accessibilityRole="header">
                {t('room.infoTitle')}
              </AppText>
            </View>
            <View style={[styles.quote, { backgroundColor: theme.blush }]}>
              <AppText numberOfLines={3}>{text}</AppText>
            </View>
            <Row icon="send" title={t('room.tick.sent')} value={when(message.created_at)} />
            {message.edited_at ? (
              <Row icon="pencil" title={t('room.edited')} value={when(message.edited_at)} />
            ) : null}
            <Row
              icon={delivered ? 'email-check-outline' : 'email-fast-outline'}
              title={t(delivered ? 'room.info.arrived' : 'room.info.notDelivered')}
            />
            <Row
              icon={seen ? 'heart' : 'heart-outline'}
              color={seen ? 'couple' : 'textSecondary'}
              title={t(seen ? 'room.info.seen' : 'room.info.notSeen')}
              value={seen ? undefined : t('room.info.notSeenHint', { name: partnerName })}
            />
          </View>
        </>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  letter: { borderWidth: 1, borderRadius: Radius.xl, padding: Spacing.three, gap: Spacing.snug },
  seal: { alignItems: 'center', gap: Spacing.one },
  quote: { borderRadius: Radius.lg, padding: Spacing.snug },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.snug },
  words: { flex: 1 },
});
