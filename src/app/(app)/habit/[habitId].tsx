import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Banner, Button, ScreenHeader, Skeleton } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { HabitForm } from '@/features/habits/components/habit-form';
import { useHabit } from '@/features/habits/use-habit';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';

/** F10 and F11: edit or delete. Open with `router.push('/habit/<habitId>')`. */
export default function EditHabitScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const { habitId } = useLocalSearchParams<{ habitId: string }>();
  const { habit, error, reload } = useHabit(habitId);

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
                onPress={reload}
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
