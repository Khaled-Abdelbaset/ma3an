import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Banner, Button, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { setNickname } from '@/features/profile/api';
import { NICKNAME_MAX } from '@/features/profile/logic';
import { LockSettings } from '@/features/room-lock/components/lock-settings';
import { useTranslation } from '@/i18n';
import { queryKeys } from '@/lib/query/keys';

import { useCoupleRoom } from '../use-couple-room';
import { LeaveRoom } from './leave-room';

/** The name I call my partner, which they see too. Blank goes back to their own name. */
function PartnerNickname({
  spaceId,
  partnerId,
  userId,
  saved,
}: {
  spaceId: string;
  partnerId: string;
  userId: string;
  saved: string;
}) {
  const client = useQueryClient();
  const { t } = useTranslation();
  /** Null until I type, so the saved name shows even if it loads late. */
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (draft === null) return;
    setBusy(true);
    setError(null);
    const result = await setNickname(spaceId, partnerId, draft);
    setBusy(false);
    if (result.error !== null) return setError(result.error);
    void client.invalidateQueries({ queryKey: queryKeys.peopleOf(userId, spaceId) });
    setDraft(null);
  }

  return (
    <View style={styles.section}>
      <TextField
        label={t('roomSettings.nickname')}
        helper={t('roomSettings.nicknameHint')}
        value={draft ?? saved}
        onChangeText={setDraft}
        maxLength={NICKNAME_MAX}
      />
      {error ? <Banner tone="error" message={error} /> : null}
      {draft !== null && draft !== saved ? (
        <Button title={t('common.save')} variant="secondary" loading={busy} onPress={save} />
      ) : null}
    </View>
  );
}

export function RoomSettings({ spaceId }: { spaceId: string }) {
  const { t } = useTranslation();
  const { userId, partnerId, partnerNickname, alone } = useCoupleRoom(spaceId);

  return (
    <LockSettings spaceId={spaceId}>
      {userId && partnerId ? (
        <PartnerNickname
          spaceId={spaceId}
          partnerId={partnerId}
          userId={userId}
          saved={partnerNickname}
        />
      ) : null}
      <View style={styles.section}>
        <AppText variant="caption" color="textSecondary">
          {t('roomSettings.leaveHint')}
        </AppText>
        <LeaveRoom spaceId={spaceId} alone={alone} />
      </View>
    </LockSettings>
  );
}

const styles = StyleSheet.create({ section: { gap: Spacing.two } });
