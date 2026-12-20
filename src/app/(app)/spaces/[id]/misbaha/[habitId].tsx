import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';

import {
  AppText,
  Banner,
  Button,
  EmptyState,
  Icon,
  OfflineBanner,
  ProgressRing,
  Skeleton,
} from '@/components/ui';
import { elevation, FontFamily, Radius, Spacing } from '@/constants/theme';
import { findCheckin } from '@/features/checkins/logic';
import {
  dhikrTypography,
  effectiveDelta,
  feedbackFor,
  hapticFor,
  misbahaProgress,
  remaining,
  shownCount,
} from '@/features/checkins/misbaha';
import { usePop } from '@/features/checkins/use-pop';
import { useToday } from '@/features/checkins/use-today';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { haptic } from '@/lib/motion/haptics';

/** Taps are saved together after this quiet time, so a fast dhikr is one request, not hundreds. */
const FLUSH_AFTER_MS = 500;

/**
 * F13 and R6: full-screen misbaha for a Counter habit. Opens from the habit card on Today.
 * The dhikr is set large, the ring shows progress, the big disc is the tap surface and the
 * controls sit at the bottom, within the thumb's reach.
 */
export default function MisbahaScreen() {
  const { id, habitId } = useLocalSearchParams<{ id: string; habitId: string }>();
  const { t, formatNumber } = useTranslation();
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const { width } = useWindowDimensions();
  const { data, loading, error, userId, bump, clearError } = useToday(id);
  const habit = data?.habits.find((h) => h.id === habitId);
  const saved = habit && userId ? (findCheckin(data!.checkins, habit.id, userId)?.count ?? 0) : 0;

  // Taps not yet sent. The ref is the truth (no stale closures); the state only redraws.
  const unsentRef = useRef(0);
  const [unsent, setUnsent] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedRef = useRef(saved);
  const habitRef = useRef(habit);
  const bumpRef = useRef(bump);
  useEffect(() => {
    savedRef.current = saved;
    habitRef.current = habit;
    bumpRef.current = bump;
  });

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const delta = unsentRef.current;
    const current = habitRef.current;
    if (delta === 0 || !current) return;
    unsentRef.current = 0;
    setUnsent(0);
    // bump() updates the screen first, then saves through bump_checkin(); the server clamps.
    void bumpRef.current(current, delta);
  }, []);

  // Never lose taps: save when leaving the screen or the app.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') flush();
    });
    return () => {
      subscription.remove();
      flush();
    };
  }, [flush]);

  // Tactile feedback: the disc dips under the finger; the number pops on every change.
  const disc = usePop(1, 0.96);
  const number = usePop(1.08, 1);
  const celebrate = usePop(1.06, 1);
  const lastCount = useRef<number | null>(null);
  const wasFinished = useRef(false);

  const add = useCallback(
    (delta: number) => {
      const current = habitRef.current;
      if (!current) return;
      const before = shownCount(savedRef.current, unsentRef.current, current.target);
      const change = effectiveDelta(before, delta, current.target);
      if (change === 0) return;
      unsentRef.current += change;
      setUnsent(unsentRef.current);
      const feedback = feedbackFor(before, before + change, current.target);
      if (feedback) haptic[hapticFor(feedback)]();
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, FLUSH_AFTER_MS);
    },
    [flush],
  );

  const count = habit ? shownCount(saved, unsent, habit.target) : 0;
  const finished = !!habit && count >= habit.target;
  const { pop: popNumber } = number;
  const { pop: popCelebrate } = celebrate;
  useEffect(() => {
    if (lastCount.current !== null && lastCount.current !== count) popNumber();
    lastCount.current = count;
    if (finished && !wasFinished.current) popCelebrate();
    wasFinished.current = finished;
  }, [count, finished, popNumber, popCelebrate]);

  const size = Math.min(Math.max(width - Spacing.five * 2, 220), 320);

  if (loading) {
    return (
      <View style={[styles.container, styles.center, { backgroundColor: theme.background }]}>
        <Stack.Screen options={{ headerShown: true, title: t('misbaha.title') }} />
        <Skeleton width={size} height={size} radius={size / 2} />
      </View>
    );
  }
  if (!habit || habit.kind !== 'counter') {
    return (
      <View style={[styles.container, styles.center, { backgroundColor: theme.background }]}>
        <Stack.Screen options={{ headerShown: true, title: t('misbaha.title') }} />
        <EmptyState icon="counter" title={t('misbaha.none')} />
      </View>
    );
  }

  const progress = misbahaProgress(count, habit.target);
  const accent = finished ? theme.success : theme.primary;
  const type = dhikrTypography(habit.title);

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: t('misbaha.title'),
          headerShadowVisible: false,
          headerStyle: { backgroundColor: theme.background },
          headerTintColor: theme.text,
          headerTitleStyle: { fontFamily: FontFamily.semibold },
        }}
      />
      <View style={styles.banner}>
        <OfflineBanner />
      </View>
      {error ? (
        <View style={styles.banner}>
          <Banner tone="error" message={error} onDismiss={clearError} />
        </View>
      ) : null}

      <ScrollView
        style={styles.dhikrScroll}
        contentContainerStyle={styles.dhikrBox}
        showsVerticalScrollIndicator={false}
      >
        <AppText
          accessibilityRole="header"
          style={[
            styles.dhikr,
            {
              fontFamily: FontFamily.semibold,
              fontSize: type.fontSize,
              lineHeight: type.lineHeight,
            },
          ]}
        >
          {habit.title}
        </AppText>
      </ScrollView>

      <View style={styles.tapZone}>
        <Animated.View style={{ transform: [{ scale: disc.scale }] }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('misbaha.tapLabel', {
              title: habit.title,
              count,
              target: habit.target,
            })}
            onPress={() => add(1)}
            onPressIn={disc.pressIn}
            onPressOut={disc.pressOut}
            style={[
              styles.disc,
              { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.surface },
              elevation('mid', dark),
              dark && { borderWidth: 1, borderColor: theme.border },
            ]}
          >
            <ProgressRing
              progress={progress}
              size={size - 16}
              strokeWidth={14}
              color={accent}
              accessibilityLabel={t('habitCard.progress', { count, target: habit.target })}
            >
              <Animated.View style={[styles.inner, { transform: [{ scale: celebrate.scale }] }]}>
                <Animated.View style={{ transform: [{ scale: number.scale }] }}>
                  <AppText
                    maxFontSizeMultiplier={1}
                    style={[
                      styles.count,
                      { color: finished ? theme.success : theme.text, fontFamily: FontFamily.bold },
                    ]}
                  >
                    {formatNumber(count)}
                  </AppText>
                </Animated.View>
                <AppText variant="heading" color="textSecondary">
                  {t('misbaha.outOf', { target: habit.target })}
                </AppText>
                {finished ? (
                  <View style={styles.complete}>
                    <Icon name="check-circle" size={20} color="success" />
                    <AppText variant="label" color="success">
                      {t('misbaha.complete')}
                    </AppText>
                  </View>
                ) : (
                  <AppText variant="caption" color="textSecondary">
                    {t('misbahaUi.remaining', { count: remaining(count, habit.target) })}
                  </AppText>
                )}
              </Animated.View>
            </ProgressRing>
          </Pressable>
        </Animated.View>
      </View>

      <View style={styles.controls}>
        <Button
          title={t('misbaha.undo', { n: 1 })}
          accessibilityLabel={t('misbaha.undoLabel')}
          icon="undo"
          variant="outline"
          size="lg"
          disabled={count <= 0}
          onPress={() => add(-1)}
          style={styles.control}
        />
        <Button
          title={t('misbaha.plus', { n: 10 })}
          accessibilityLabel={t('misbaha.plusTenLabel')}
          variant="secondary"
          size="lg"
          disabled={finished}
          onPress={() => add(10)}
          style={styles.control}
        />
        <Button
          title={t('misbaha.plus', { n: 100 })}
          accessibilityLabel={t('misbaha.plusHundredLabel')}
          variant="secondary"
          size="lg"
          disabled={finished}
          onPress={() => add(100)}
          style={styles.control}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  banner: { paddingHorizontal: Spacing.three },
  // The dhikr takes the upper part and scrolls if a long text does not fit.
  dhikrScroll: { flexGrow: 0, maxHeight: 220 },
  dhikrBox: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dhikr: { textAlign: 'center' },
  tapZone: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  disc: { alignItems: 'center', justifyContent: 'center' },
  inner: { alignItems: 'center', justifyContent: 'center', gap: Spacing.half },
  count: { fontSize: 76, lineHeight: 100, textAlign: 'center' },
  complete: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  controls: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.four,
    paddingTop: Spacing.two,
  },
  control: { flex: 1, paddingHorizontal: Spacing.two, borderRadius: Radius.lg },
});
