import { useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';

import { AppText, Button, Icon } from '@/components/ui';
import { SoftContext } from '@/components/ui/soft';
import { Motion, Radius, Spacing, elevation } from '@/constants/theme';
import { useBeat } from '@/features/room/board/components/use-beat';
import { formatReminderTime, parseRemindAt } from '@/features/reminders/time';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useTimeFormat } from '@/hooks/use-time-format';
import { useTranslation } from '@/i18n';

import { todayLine } from '../format';
import type { DateView } from '../logic';
import { IconCircle } from './date-list';

const STAYS = 7000;

/**
 * V6-11: the day of a date, once. It opens in the middle, then shrinks away up into the pill.
 * With reduced motion it only appears and goes, and waits to be closed.
 */
export function DayPopup({
  view,
  more,
  pill,
  onClosed,
}: {
  view: DateView;
  /** The other dates that are also today. */
  more: number;
  pill: RefObject<ComponentRef<typeof View> | null>;
  onClosed: () => void;
}) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const { t } = useTranslation();
  const { clock } = useTimeFormat();
  const { height } = useWindowDimensions();
  const heart = useBeat(1.3);
  const [enter] = useState(() => new Animated.Value(0));
  const [leave] = useState(() => new Animated.Value(0));
  const [up, setUp] = useState(0);
  const still = useRef(true);
  const closing = useRef(false);

  function close() {
    if (closing.current) return;
    closing.current = true;
    if (still.current) return onClosed();
    const shrink = (to: number) => {
      setUp(to);
      Animated.timing(leave, { toValue: 1, duration: Motion.slow, useNativeDriver: true }).start(
        onClosed,
      );
    };
    if (!pill.current) return shrink(0);
    pill.current.measureInWindow((_x, y, _width, tall) => shrink(y + tall / 2 - height / 2));
  }
  // The timer calls the newest `close`.
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    Promise.all([
      AccessibilityInfo.isReduceMotionEnabled(),
      AccessibilityInfo.isScreenReaderEnabled(),
    ])
      .catch(() => [true, true])
      .then(([reduced, reader]) => {
        if (!active) return;
        still.current = reduced;
        if (reduced) return enter.setValue(1);
        Animated.spring(enter, { toValue: 1, bounciness: 9, useNativeDriver: true }).start();
        // Nothing closes by itself under a screen reader.
        if (!reader) timer = setTimeout(() => latest.current(), STAYS);
      });
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [enter]);

  const { title, time, icon, kind } = view.date;
  const parsed = parseRemindAt(time);
  const gone = leave.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={close}>
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: theme.overlay, opacity: gone }]}
      />
      <Pressable accessible={false} onPress={close} style={StyleSheet.absoluteFill} />
      <View pointerEvents="box-none" style={styles.middle}>
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.card,
            elevation('high', dark),
            {
              backgroundColor: theme.blush,
              opacity: Animated.multiply(enter, gone),
              transform: [
                {
                  translateY: leave.interpolate({ inputRange: [0, 1], outputRange: [0, up] }),
                },
                {
                  scale: Animated.multiply(
                    enter.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }),
                    leave.interpolate({ inputRange: [0, 1], outputRange: [1, 0.12] }),
                  ),
                },
              ],
            },
          ]}
        >
          <Animated.View style={{ transform: [{ scale: heart }] }}>
            <Icon name="heart" size={28} color="couple" />
          </Animated.View>
          <AppText variant="label" color="coupleText">
            {t('ourDates.today')}
          </AppText>
          <IconCircle icon={icon} size={88} />
          <AppText variant="title" accessibilityRole="header" style={styles.centered}>
            {title}
          </AppText>
          {kind === 'countdown' ? null : (
            <AppText variant="bodyStrong" color="coupleText" style={styles.centered}>
              {todayLine(view)}
            </AppText>
          )}
          {parsed ? (
            <AppText color="textSecondary">{formatReminderTime(parsed, clock)}</AppText>
          ) : null}
          {more > 0 ? (
            <AppText variant="caption" color="textSecondary">
              {t('ourDates.moreToday', { count: more })}
            </AppText>
          ) : null}
          <SoftContext.Provider value="rose">
            <Button title={t('ourDates.popupDone')} onPress={close} />
          </SoftContext.Provider>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  card: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
    borderRadius: Radius.xl + Spacing.two,
  },
  centered: { textAlign: 'center' },
});
