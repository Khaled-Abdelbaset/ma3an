import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, Vibration } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { findCheckin } from '@/features/checkins/logic';
import {
  effectiveDelta,
  feedbackFor,
  shownCount,
  vibrationPattern,
} from '@/features/checkins/misbaha';
import { useToday } from '@/features/checkins/use-today';
import { useTheme } from '@/hooks/use-theme';
import { formatNumber } from '@/lib/format';

const GREEN = '#2E9E5B';
/** Taps are saved together after this quiet time, so a fast dhikr is one request, not hundreds. */
const FLUSH_AFTER_MS = 500;

/** F13: full-screen misbaha for a Counter habit. Opens from the habit card on Today. */
export default function MisbahaScreen() {
  const { id, habitId } = useLocalSearchParams<{ id: string; habitId: string }>();
  const theme = useTheme();
  const { data, loading, error, userId, bump } = useToday(id);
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
      if (feedback) Vibration.vibrate(vibrationPattern(feedback));
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, FLUSH_AFTER_MS);
    },
    [flush],
  );
  if (loading) return <ActivityIndicator style={styles.center} />;
  if (!habit || habit.kind !== 'counter') {
    return (
      <ThemedView style={styles.center}>
        <ThemedText themeColor="textSecondary">لا توجد مسبحة لهذه العادة</ThemedText>
      </ThemedView>
    );
  }

  const count = shownCount(saved, unsent, habit.target);
  const finished = count >= habit.target;
  const button = [styles.button, { backgroundColor: theme.backgroundSelected }];

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: 'المسبحة' }} />
      {error ? (
        <ThemedText accessibilityRole="alert" style={styles.error}>
          {error}
        </ThemedText>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${habit.title}: ${formatNumber(count)} من ${formatNumber(habit.target)}. اضغط للزيادة`}
        onPress={() => add(1)}
        style={styles.tapArea}
      >
        <ThemedText type="subtitle" style={styles.dhikr}>
          {habit.title}
        </ThemedText>
        <ThemedText style={[styles.count, finished && { color: GREEN }]}>
          {formatNumber(count)}
        </ThemedText>
        <ThemedText type="subtitle" themeColor="textSecondary">
          {`من ${formatNumber(habit.target)}`}
        </ThemedText>
        {finished ? <ThemedText style={{ color: GREEN }}>✓ أتممت العدد</ThemedText> : null}
      </Pressable>
      <ThemedView style={styles.buttons}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="تراجع واحد"
          style={button}
          onPress={() => add(-1)}
        >
          <ThemedText>تراجع −١</ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="زيادة عشرة"
          style={button}
          onPress={() => add(10)}
        >
          <ThemedText>+١٠</ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="زيادة مئة"
          style={button}
          onPress={() => add(100)}
        >
          <ThemedText>+١٠٠</ThemedText>
        </Pressable>
      </ThemedView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tapArea: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  dhikr: { textAlign: 'center', paddingHorizontal: Spacing.three },
  count: { fontSize: 96, lineHeight: 112, fontWeight: '700' },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
    padding: Spacing.three,
    justifyContent: 'center',
  },
  button: { borderRadius: 16, paddingVertical: Spacing.three, paddingHorizontal: Spacing.four },
  error: { padding: Spacing.three, color: '#C0392B', textAlign: 'center' },
});
