import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { getHabit, type Habit } from '@/features/habits/api';
import { HabitForm } from '@/features/habits/components/habit-form';

/** F10 and F11: edit or delete. Open with `router.push('/habit/<habitId>')`. */
export default function EditHabitScreen() {
  const router = useRouter();
  const { habitId } = useLocalSearchParams<{ habitId: string }>();
  const [habit, setHabit] = useState<Habit | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getHabit(habitId).then((result) => {
      if (!active) return;
      if (result.error) setError(result.error);
      else setHabit(result.data);
    });
    return () => {
      active = false;
    };
  }, [habitId]);

  if (!habit) {
    return (
      <ThemedView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        {error ? <ThemedText>{error}</ThemedText> : <ActivityIndicator />}
      </ThemedView>
    );
  }
  return <HabitForm spaceId={habit.space_id} habit={habit} onDone={() => router.back()} />;
}
