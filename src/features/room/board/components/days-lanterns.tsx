import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { FontFamily, Radius, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

import type { TimeTogether } from '../../days-of-us';
import { BOARD } from '../palette';
import { useBeat } from './use-beat';

/** One glowing lantern: the number, and what it counts. */
function Lantern({ value, unit, delay }: { value: number; unit: string; delay: number }) {
  const sway = useBeat(1.07, 2200, delay);
  return (
    <Animated.View style={[styles.lantern, { transform: [{ scale: sway }] }]}>
      <AppText style={styles.number}>{formatNumber(value)}</AppText>
      <AppText variant="caption" style={styles.muted}>
        {unit}
      </AppText>
    </Animated.View>
  );
}

/**
 * How long it has been the two of us, as lanterns with a beating heart between them. Null time:
 * there is no "days together" date yet. `name` is what the couple called that date. A screen
 * reader hears `label` and the name as one sentence.
 */
export function DaysLanterns({
  time,
  name,
  label,
  onPress,
}: {
  time: TimeTogether | null;
  name: string | null;
  label: string;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const heart = useBeat(1.3);
  const first = time !== null && time.years === 0 && time.days === 0;
  const counting = time !== null && !first;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={counting && name ? `${label}. ${name}` : label}
      hitSlop={Spacing.two}
      onPress={onPress}
      style={styles.wrap}
    >
      {counting ? (
        <>
          <View style={styles.row}>
            {time.years > 0 ? (
              <Lantern
                value={time.years}
                unit={t('roomHome.yearsUnit', { count: time.years })}
                delay={0}
              />
            ) : null}
            <Animated.View style={{ transform: [{ scale: heart }] }}>
              <Icon name="heart" size={18} color={BOARD.accent} />
            </Animated.View>
            {time.days > 0 ? (
              <Lantern
                value={time.days}
                unit={t('roomHome.daysUnit', { count: time.days })}
                delay={400}
              />
            ) : null}
          </View>
          {name ? (
            <AppText variant="caption" numberOfLines={2} style={[styles.muted, styles.name]}>
              {name}
            </AppText>
          ) : null}
        </>
      ) : (
        <View style={[styles.lantern, styles.row]}>
          <Animated.View style={{ transform: [{ scale: heart }] }}>
            <Icon name="heart" size={14} color={BOARD.accent} />
          </Animated.View>
          <AppText variant="caption" style={styles.muted}>
            {label}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: Spacing.half },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  lantern: {
    alignItems: 'center',
    minWidth: 64,
    paddingHorizontal: Spacing.snug,
    paddingVertical: Spacing.half,
    backgroundColor: BOARD.panel,
    borderWidth: 1,
    borderColor: BOARD.line,
    borderRadius: Radius.lg,
  },
  number: { fontFamily: FontFamily.love, fontSize: 20, lineHeight: 32, color: BOARD.fresh },
  muted: { color: BOARD.muted },
  name: { textAlign: 'center' },
});
