import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/ui';
import { ScheduleFlow } from '@/features/room/scheduled/components/schedule-flow';
import { draftFromRow, EMPTY_DRAFT } from '@/features/room/scheduled/logic';
import { announceScheduled } from '@/features/room/scheduled/saved';
import { useScheduled } from '@/features/room/scheduled/use-scheduled';
import { newClientId } from '@/features/room/logic';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

/**
 * MS7: write a message for later, one question at a time. `text` is what the chat's box held;
 * `edit` is the id of a saved one to change.
 */
export default function ScheduleMessageScreen() {
  const { id, edit, text } = useLocalSearchParams<{ id: string; edit?: string; text?: string }>();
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
      initial={row ? draftFromRow(row) : { ...EMPTY_DRAFT, body: text ?? '' }}
      partnerName={partnerName}
      onClose={() => router.back()}
      onSaved={() => {
        if (!text) return router.back();
        // Came from the chat: clear its box and show where the message is kept.
        announceScheduled();
        router.replace(`/spaces/${id}/room-scheduled` as Href);
      }}
    />
  );
}

const styles = StyleSheet.create({ center: { flex: 1, justifyContent: 'center' } });
