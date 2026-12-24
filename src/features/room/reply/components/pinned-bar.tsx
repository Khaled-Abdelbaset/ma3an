import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { MinTarget, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { quoteOf } from '../logic';
import { usePins } from '../use-reply-data';
import { useQuoteText } from './quote-preview';

/** Under the chat header while something is pinned: the newest pin, and the way to the list. */
export function PinnedBar({ spaceId, onOpen }: { spaceId: string; onOpen: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { pins } = usePins(spaceId);
  const latest = useQuoteText(quoteOf(pins[0]));
  if (pins.length === 0) return null;
  const title = t('reply.pinnedCount', { count: pins.length });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${latest}`}
      onPress={onOpen}
      style={[styles.bar, { borderColor: theme.border }]}
    >
      <Icon name="pin" size={20} color="primary" />
      <View style={styles.words}>
        <AppText variant="caption" color="primary">
          {title}
        </AppText>
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
          {latest}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTarget,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  words: { flex: 1 },
});
