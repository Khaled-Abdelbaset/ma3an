import { useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Banner, Button, Dialog, Icon, ListRow } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { roomStore } from '@/features/room/local';
import { unlocks } from '@/features/room-lock/unlock';
import { leaveSpace } from '@/features/spaces/api';
import { useTranslation } from '@/i18n';
import { queryKeys } from '@/lib/query/keys';

/** MA3-322: leaving the Room. The last one out deletes it, which the question says. */
export function LeaveRoom({
  spaceId,
  alone,
  row = false,
}: {
  spaceId: string;
  alone: boolean;
  /** As a settings row instead of a button. */
  row?: boolean;
}) {
  const router = useRouter();
  const client = useQueryClient();
  const userId = useSession().session?.user.id ?? '';
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function leave() {
    setBusy(true);
    setError(null);
    const result = await leaveSpace(spaceId);
    setBusy(false);
    setAsking(false);
    if (result.error !== null) return setError(result.error);
    unlocks.forget(userId, spaceId);
    await roomStore.forgetRoom({ userId, spaceId });
    client.setQueryData(queryKeys.myRoom(userId), null);
    router.dismissTo('/' as Href);
  }

  return (
    <View style={styles.wrap}>
      {error ? <Banner tone="error" message={error} /> : null}
      {row ? (
        <ListRow
          style={openRow}
          leading={<Icon name="logout" color="error" />}
          title={t('room.leave')}
          onPress={() => setAsking(true)}
        />
      ) : (
        <Button
          title={t('room.leave')}
          icon="logout"
          variant="danger"
          fullWidth
          onPress={() => setAsking(true)}
        />
      )}
      <Dialog
        visible={asking}
        title={t('room.leave')}
        message={t(alone ? 'room.leaveLast' : 'room.leaveMessage')}
        onDismiss={() => setAsking(false)}
        actions={[
          { label: t('room.leave'), variant: 'danger', loading: busy, onPress: leave },
          { label: t('common.cancel'), variant: 'ghost', onPress: () => setAsking(false) },
        ]}
      />
    </View>
  );
}

/** A settings row without a fill. */
const openRow = { backgroundColor: 'transparent', paddingHorizontal: 0 } as const;

const styles = StyleSheet.create({ wrap: { gap: Spacing.two } });
