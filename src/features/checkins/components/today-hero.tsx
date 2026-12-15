import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { AppText, Icon, ProgressRing, Skeleton } from '@/components/ui';
import { Motion, Radius, Spacing } from '@/constants/theme';
import { SpaceBackground } from '@/features/spaces/components/space-background';
import type { SpaceBackground as Background } from '@/features/spaces/appearance';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { heroPalette, justCompleted, togetherRatio, type Tally } from '../today-view';
import { useReducedMotion } from '../use-reduced-motion';
import { WeekStrip, type WeekDay } from './week-strip';

/**
 * Header of the Today screen: the space's title on its background (color or photo, text always
 * readable), the streak with a flame, the done-together ring and the 7-day strip. When the
 * whole group finishes, the ring swells once and a short message appears (no loops).
 */
export function TodayHero({
  title,
  background,
  photoUrl,
  streak,
  streakCapped,
  done,
  counted,
  week,
  day,
  memberCount,
}: {
  /** null while the space's appearance is loading. */
  title: string | null;
  background: Background;
  photoUrl: string | null;
  streak: number;
  streakCapped: boolean;
  done: number;
  counted: number;
  week: WeekDay[];
  day: string;
  memberCount: number;
}) {
  const { t, formatNumber } = useTranslation();
  const theme = useTheme();
  const reduced = useReducedMotion();
  const palette = heroPalette(background, theme);
  const allDone = counted > 0 && done === counted;

  const [swell] = useState(() => new Animated.Value(1));
  const [message] = useState(() => new Animated.Value(allDone ? 1 : 0));
  const previous = useRef<Tally | null>(null);
  useEffect(() => {
    const next = { done, counted };
    if (justCompleted(previous.current, next) && !reduced) {
      Animated.sequence([
        Animated.timing(swell, { toValue: 1.12, duration: Motion.base, useNativeDriver: true }),
        Animated.spring(swell, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }),
      ]).start();
    }
    previous.current = next;
    Animated.timing(message, {
      toValue: allDone ? 1 : 0,
      duration: reduced ? 0 : Motion.slow,
      useNativeDriver: true,
    }).start();
  }, [done, counted, allDone, reduced, swell, message]);

  return (
    <SpaceBackground
      background={background}
      photoUrl={photoUrl}
      style={[styles.hero, { backgroundColor: palette.background }]}
    >
      <View style={styles.content}>
        <View style={styles.top}>
          <View style={styles.titles}>
            {title === null ? (
              <Skeleton width={160} height={28} />
            ) : (
              <AppText
                variant="title"
                accessibilityRole="header"
                style={{ color: palette.foreground }}
                numberOfLines={2}
              >
                {title}
              </AppText>
            )}
            <View
              accessible
              accessibilityLabel={t('streak.label', { count: streak })}
              style={[styles.streak, { backgroundColor: theme.streakSoft }]}
            >
              <Icon name="fire" size={20} color="streak" />
              <AppText variant="label" color="streak">
                {streak > 0
                  ? t(streakCapped ? 'streak.daysCapped' : 'streak.days', { count: streak })
                  : t('todayUi.streakStart')}
              </AppText>
            </View>
          </View>

          <Animated.View
            style={[styles.disc, { backgroundColor: theme.surface, transform: [{ scale: swell }] }]}
          >
            <ProgressRing
              progress={togetherRatio(done, counted)}
              size={84}
              strokeWidth={9}
              color={allDone ? theme.success : theme.primary}
              accessibilityLabel={t('today.together', { done, total: counted })}
            >
              {counted > 0 ? (
                <AppText variant="heading" color={allDone ? 'success' : 'text'}>
                  {`${formatNumber(done)}/${formatNumber(counted)}`}
                </AppText>
              ) : (
                <Icon name="check" size={28} color="textSecondary" />
              )}
            </ProgressRing>
          </Animated.View>
        </View>

        {counted > 0 ? (
          <AppText variant="bodyStrong" style={{ color: palette.foreground }}>
            {t('today.together', { done, total: counted })}
          </AppText>
        ) : null}

        <WeekStrip week={week} today={day} palette={palette} />

        {allDone ? (
          <Animated.View
            accessibilityLiveRegion="polite"
            style={[styles.message, { backgroundColor: palette.overlay, opacity: message }]}
          >
            <Icon name="check-decagram" size={22} color={palette.foreground} />
            <AppText
              variant="bodyStrong"
              style={[styles.messageText, { color: palette.foreground }]}
            >
              {t(memberCount > 1 ? 'todayUi.allDoneMany' : 'todayUi.allDoneSolo')}
            </AppText>
          </Animated.View>
        ) : null}
      </View>
    </SpaceBackground>
  );
}

const styles = StyleSheet.create({
  hero: { flex: 0, borderRadius: Radius.xl, overflow: 'hidden' },
  content: { padding: Spacing.four, gap: Spacing.three },
  top: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  titles: { flex: 1, gap: Spacing.two, alignItems: 'flex-start' },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two + 2,
    borderRadius: Radius.pill,
  },
  disc: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.md,
  },
  messageText: { flex: 1 },
});
