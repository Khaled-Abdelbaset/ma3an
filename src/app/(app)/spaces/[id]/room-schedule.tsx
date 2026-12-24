import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/ui';
import { ScheduleFlow } from '@/features/room/scheduled/components/schedule-flow';
import { draftFromRow, EMPTY_DRAFT } from '@/features/room/scheduled/logic';
import { useScheduled } from '@/features/room/scheduled/use-scheduled';
import { newClientId } from '@/features/room/logic';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

/**
 * MS7: write a message for later, one question at a time. `edit` is the id of a saved one to change.
 */
export default function ScheduleMessageScreen() {
  const { id, edit } = useLocalSearchParams<{ id: string; edit?: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const { partnerName } = useCoupleRoom(id);
  const { list, loading } = useScheduled(id);
  const [newId] = useState(newClientId);
  const row = edit ? list?.find((r) => r.id === edit) : undefined;

  if (edit && !row) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        {loading ? (
          <ActivityIndicator color={theme.primary} accessibilityLabel={t('polish.loading')} />
        ) : (
          <EmptyState
            icon="email-check-outline"
            title={t('later.err.gone')}
            actionLabel={t('common.back')}
            onAction={() => router.back()}
          />
        )}
      </View>
    );
  }

  return (
    <ScheduleFlow
      spaceId={id}
      scheduleId={edit ?? newId}
      editing={!!edit}
      initial={row ? draftFromRow(row) : EMPTY_DRAFT}
      partnerName={partnerName}
      onClose={() => router.back()}
      onSaved={() => router.back()}
    />
  );
}

const styles = StyleSheet.create({ center: { flex: 1, justifyContent: 'center' } });
