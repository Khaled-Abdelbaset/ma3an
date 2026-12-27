import { StyleSheet, View } from 'react-native';

import { AppText, Icon, type IconName } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import type { Tick } from '../types';
import { StarMark } from './star-mark';

export const TICK_ICONS: Record<Tick, IconName> = {
  sending: 'clock-outline',
  waiting: 'clock-outline',
  failed: 'alert-circle-outline',
  sent: 'check',
  delivered: 'check-all',
  read: 'check-all',
};

/**
 * When a message was sent, with my tick. Inside a bubble it is bare; under something that has no
 * bubble (a sticker, emojis, a sound) it sits on a small background of its own, so that it can be
 * read over any chat colour.
 */
export function Stamp({
  time,
  tick,
  starred = false,
  chip,
  children,
}: {
  time: string;
  tick: Tick | null | undefined;
  starred?: boolean;
  /** Given: on its own background, in my colour or my partner's. */
  chip?: { mine: boolean };
  /** Before the time: the upload's progress. */
  children?: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.row,
        chip && styles.chip,
        chip && { backgroundColor: chip.mine ? theme.blush : theme.pill },
        chip && tick === 'failed' && { backgroundColor: theme.errorSoft },
      ]}
    >
      {children}
      {starred ? <StarMark /> : null}
      <AppText variant="caption" color="textSecondary">
        {time}
      </AppText>
      {tick ? (
        <Icon
          name={TICK_ICONS[tick]}
          size={16}
          color={tick === 'failed' ? 'error' : tick === 'read' ? 'seen' : 'textSecondary'}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  chip: { paddingHorizontal: Spacing.two, paddingVertical: 2, borderRadius: Radius.pill },
});
