import { memo, useContext, useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon, type IconName } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import type { ThreadItem } from '@/features/room/logic';
import type { Tick } from '@/features/room/types';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';
import { formatClockTime } from '@/lib/date';
import { spring, useMotion } from '@/lib/motion';

import { SecretContext } from '../context';
import { canOpen, secretLine, secretSeconds } from '../logic';
import { Envelope } from './envelope';

/** A message this new, of mine, gets the seal pressed onto it as it appears. */
const FRESH_MS = 5000;

type Props = {
  item: Extract<ThreadItem, { type: 'message' }> & { secret: string };
  partnerName: string;
  tickIcons: Record<Tick, IconName>;
  onLongPress: (messageId: string) => void;
};

/** MA3-11 (SM1, MO6): a secret in the chat: a sealed envelope, never its words. */
export const SecretBubble = memo(function SecretBubble({
  item,
  partnerName,
  tickIcons,
  onLongPress,
}: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { policy } = useMotion();
  const actions = useContext(SecretContext);
  const seconds = secretSeconds(item.secret);
  const envelope = item.id ? actions?.envelopeOf(item.id) : undefined;
  // Read once per render: a bubble that just ran out of time only refuses on the next one.
  const [now] = useState(() => Date.now());
  const line = secretLine(envelope, seconds, item.mine, now);
  const openable =
    item.id !== null &&
    canOpen(envelope, seconds, item.mine, actions?.isUnshown(item.id) ?? false, now);

  const [fresh] = useState(() => item.mine && now - Date.parse(item.createdAt) < FRESH_MS);
  const [stamp] = useState(() => new Animated.Value(fresh ? 1.3 : 1));
  useEffect(() => {
    if (!fresh) return;
    if (!policy.transforms) {
      stamp.setValue(1);
      return;
    }
    Animated.spring(stamp, { toValue: 1, ...spring.bouncy, useNativeDriver: true }).start();
  }, [fresh, policy.transforms, stamp]);

  const time = formatClockTime(item.createdAt);
  const words =
    line.key === 'secret.openedAt' ? t(line.key, { time: formatClockTime(line.at) }) : t(line.key);
  const mode = seconds === null ? t('secret.mode.once') : t('secret.seconds', { n: seconds });
  const text = `${t('secret.title')}, ${mode}. ${words}`;
  const state = item.tick ? t(`room.tick.${item.tick}` as MessageKey) : '';
  const label = item.mine
    ? t('room.a11yMine', { text, time, state })
    : t('room.a11yTheirs', { name: partnerName, text, time });

  return (
    <View style={[styles.row, item.mine ? styles.mine : styles.theirs]}>
      <Pressable
        accessible
        accessibilityRole={openable ? 'button' : 'text'}
        accessibilityLabel={label}
        accessibilityHint={item.id === null ? undefined : t('room.holdForOptions')}
        onPress={openable ? () => actions?.open(item.id as string, seconds) : undefined}
        onLongPress={item.id === null ? undefined : () => onLongPress(item.id as string)}
        style={[
          styles.bubble,
          { backgroundColor: item.mine ? theme.coupleSoft : theme.surfaceSoft },
        ]}
      >
        <Animated.View style={{ transform: [{ scale: stamp }] }}>
          <Envelope width={120} open={!!envelope?.opened_at} />
        </Animated.View>
        <AppText variant="label">{words}</AppText>
        <AppText variant="caption" color="textSecondary">
          {mode}
        </AppText>
        <View style={styles.meta}>
          <AppText variant="caption" color="textSecondary">
            {time}
          </AppText>
          {item.tick ? (
            <Icon
              name={tickIcons[item.tick]}
              size={16}
              color={item.tick === 'read' ? 'primary' : 'textSecondary'}
            />
          ) : null}
        </View>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { paddingVertical: Spacing.half },
  mine: { alignItems: 'flex-end' },
  theirs: { alignItems: 'flex-start' },
  bubble: {
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.lg,
    gap: Spacing.half,
  },
  meta: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', gap: Spacing.one },
});
