import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { AppText, Banner, BottomSheet, Button, TextField } from '@/components/ui';
import { useSession } from '@/features/auth/session-provider';
import { useTranslation } from '@/i18n';
import { queryKeys } from '@/lib/query/keys';

import { ROOM_NAME_MAX } from '../my-room';
import { saveRoomName } from './api';

/** Either of the two names the Room. Mounted while open, so it starts from the saved name. */
export function RoomNameSheet({
  spaceId,
  saved,
  onClose,
}: {
  spaceId: string;
  saved: string | null;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const userId = useSession().session?.user.id ?? '';
  const { t } = useTranslation();
  const [draft, setDraft] = useState(saved ?? '');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function save(name: string) {
    setBusy(true);
    setFailed(false);
    const ok = await saveRoomName(spaceId, name);
    setBusy(false);
    if (!ok) return setFailed(true);
    void client.invalidateQueries({ queryKey: queryKeys.myRoom(userId) });
    onClose();
  }

  return (
    <BottomSheet
      visible
      onDismiss={onClose}
      keepOnSwipe={busy}
      accessibilityLabel={t('roomHome.name')}
    >
      <AppText variant="heading" accessibilityRole="header">
        {t('roomHome.name')}
      </AppText>
      <TextField
        label={t('roomHome.nameLabel')}
        value={draft}
        onChangeText={setDraft}
        maxLength={ROOM_NAME_MAX}
      />
      {failed ? <Banner tone="error" message={t('roomHome.nameFailed')} /> : null}
      <Button
        title={t('common.save')}
        fullWidth
        size="lg"
        loading={busy}
        disabled={!draft.trim()}
        onPress={() => void save(draft)}
      />
      {saved ? (
        <Button
          title={t('roomHome.useNames')}
          variant="ghost"
          disabled={busy}
          onPress={() => void save('')}
        />
      ) : null}
    </BottomSheet>
  );
}
