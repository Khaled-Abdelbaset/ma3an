import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { Banner, Dialog } from '@/components/ui';
import {
  rotateRoomKey,
  sealOldRows,
  shareRoomKey,
  switchRoom,
} from '@/features/room/sealed/room-actions';
import { useTranslation } from '@/i18n';

import { useRoomKeyStatus } from '../use-room-key';

/**
 * Keeps the Room key where it has to be, quietly, except for the one question: whether the other
 * phone may see the Room's details (PRIVACY_DESIGN.md §14.1). The question is what stops a server
 * that hands out a false phone key from being given everything.
 */
export function RoomKeyGate({ spaceId }: { spaceId: string }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const status = useRoomKeyStatus(spaceId).data;
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const running = useRef<string | null>(null);
  const step = status?.step;

  useEffect(() => {
    const job =
      step === 'rotate'
        ? rotateRoomKey
        : step === 'switch'
          ? switchRoom
          : step === 'convert'
            ? sealOldRows
            : null;
    // Once per step per run of the app: a failure is tried again at the next start.
    if (!job || running.current === step) return;
    running.current = step ?? null;
    void job(spaceId).then(
      () => client.invalidateQueries(),
      () => undefined,
    );
  }, [step, spaceId, client]);

  if (step !== 'ask' || asked) return null;

  const later = () => {
    if (!busy) setAsked(true);
  };
  const yes = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await shareRoomKey(spaceId);
      setAsked(true);
      await client.invalidateQueries();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const name = status?.partnerName ?? '';
  return (
    <Dialog
      visible
      title={t('keys.shareRoomTitle', { name })}
      message={t('keys.shareRoomBody', { name })}
      actions={[
        { label: t('keys.shareRoomYes'), loading: busy, onPress: () => void yes() },
        { label: t('keys.later'), variant: 'ghost', onPress: later },
      ]}
      onDismiss={later}
    >
      {failed ? <Banner tone="error" message={t('error.network')} /> : null}
    </Dialog>
  );
}
