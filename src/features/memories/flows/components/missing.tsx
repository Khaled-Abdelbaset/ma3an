import { useRouter } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button, EmptyState } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

/** In place of one memory: still loading, not loaded, or no longer there. */
export function Missing({
  loading,
  error,
  onRetry,
}: {
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={[styles.center, { backgroundColor: theme.background }]}>
      {loading ? (
        <ActivityIndicator color={theme.primary} accessibilityLabel={t('polish.loading')} />
      ) : (
        <>
          <EmptyState
            icon="leaf"
            title={t(error ? 'memories.flow.loadFailed' : 'memories.flow.gone')}
            message={error ?? undefined}
            actionLabel={error ? t('common.retry') : undefined}
            onAction={error ? onRetry : undefined}
          />
          <Button title={t('common.back')} variant="ghost" onPress={() => router.back()} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.three },
});
