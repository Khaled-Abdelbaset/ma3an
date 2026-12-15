import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Banner, Button, ScreenHeader, Skeleton } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getHabit, type Habit } from '@/features/habits/api';
import { HabitForm } from '@/features/habits/components/habit-form';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';

/** F10 and F11: edit or delete. Open with `router.push('/habit/<habitId>')`. */
export default function EditHabitScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const { habitId } = useLocalSearchParams<{ habitId: string }>();
  const [habit, setHabit] = useState<Habit | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await getHabit(habitId);
    if (result.error) setError(result.error);
    else {
      setError(null);
      setHabit(result.data);
    }
  }, [habitId]);

  useEffect(() => {
    // Deferred one tick so the first load is not a synchronous setState inside the effect.
    const first = setTimeout(load, 0);
    return () => clearTimeout(first);
  }, [load]);

  if (!habit) {
    return (
      <SafeAreaView style={[styles.flex, { backgroundColor: theme.background }]}>
        <View style={styles.content}>
          <ScreenHeader title={t('habit.editTitle')} onBack={() => router.back()} />
          {error ? (
            <>
              <Banner tone="error" message={error} />
              <Button
                title={t('common.retry')}
                variant="secondary"
                icon="refresh"
                onPress={() => {
                  setError(null);
                  load();
                }}
              />
            </>
          ) : (
            <>
              <Skeleton height={56} radius={12} />
              <Skeleton height={96} radius={12} />
              <Skeleton height={56} radius={12} />
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }
  return (
    <HabitForm
      spaceId={habit.space_id}
      habit={habit}
      onDone={() => router.back()}
      onBack={() => router.back()}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three },
});
