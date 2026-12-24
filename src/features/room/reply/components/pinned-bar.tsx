import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon, IconButton } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

import type { Message } from '../../types';
import { quoteOf } from '../logic';
import { pinStep } from '../pin-step';
import { usePins } from '../use-reply-data';
import { useQuoteText } from './quote-preview';

/**
 * Under the chat header while something is pinned. A tap goes to the pinned message shown, then
 * the bar shows the one pinned before it, round and round. The button at the end opens the list.
 */
export function PinnedBar({
  spaceId,
  onJump,
  onOpen,
}: {
  spaceId: string;
  onJump: (pin: Message) => void;
  onOpen: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { pins } = usePins(spaceId);
  // Which one the next tap goes to. A new or removed newest pin starts over.
  const [step, setStep] = useState<{ newest: string; next: string } | null>(null);
  const ids = pins.map((pin) => pin.id);
  const { at, after } = pinStep(ids, step && step.newest === ids[0] ? step.next : null);
  const shown = pins[at];
  const words = useQuoteText(quoteOf(shown));
  if (!shown) return null;
  const count = pins.length;
  const title = t('reply.pinnedCount', { count });
  const place = `${formatNumber(at + 1)}/${formatNumber(count)}`;
  return (
    <View style={[styles.bar, { backgroundColor: theme.pill }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${words}`}
        accessibilityHint={t('reply.pinNext', {
          at: formatNumber(at + 1),
          count: formatNumber(count),
        })}
        onPress={() => {
          setStep({ newest: ids[0], next: after });
          onJump(shown);
        }}
        style={styles.jump}
      >
        <Icon name="pin" size={20} color="primary" />
        <View style={styles.words}>
          <AppText variant="caption" color="primary">
            {count > 1 ? `${title} · ${place}` : title}
          </AppText>
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {words}
          </AppText>
        </View>
      </Pressable>
      <IconButton
        icon="format-list-bulleted"
        size={20}
        accessibilityLabel={t('reply.pinsAll')}
        onPress={onOpen}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingStart: Spacing.three,
    paddingEnd: Spacing.one,
    marginHorizontal: Spacing.two,
    marginTop: Spacing.two,
    borderRadius: Radius.pill,
  },
  jump: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTarget,
    paddingVertical: Spacing.one,
  },
  words: { flex: 1 },
});
