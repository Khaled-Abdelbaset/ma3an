import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { Banner, Dialog } from '@/components/ui';
import { useSession } from '@/features/auth/session-provider';
import { useMyRoom } from '@/features/room/use-my-room';
import { useTranslation } from '@/i18n';

import { useDeviceKey, useStartFresh } from '../use-keys';

/**
 * The start-up check (PRIVACY_DESIGN.md §3.4). It publishes this phone's key without a word; it
 * speaks only when the person has to choose, or when another phone has taken the account.
 */
export function KeyGate() {
  const userId = useSession().session?.user.id;
  return userId ? <KeyQuestions key={userId} /> : null;
}

function KeyQuestions() {
  const { t } = useTranslation();
  const state = useDeviceKey().data?.state;
  const room = useMyRoom().data;
  const fresh = useStartFresh();
  const router = useRouter();
  // Asked once per run; Room settings keeps the way back.
  const [closed, setClosed] = useState<string | null>(null);
  if (!room || closed === state) return null;

  if (state === 'replaced') {
    const close = () => setClosed(state);
    return (
      <Dialog
        visible
        title={t('keys.replacedTitle')}
        message={t('keys.replaced')}
        actions={[{ label: t('common.done'), onPress: close }]}
        onDismiss={close}
      />
    );
  }
  if (state !== 'needsChoice') return null;

  const later = () => {
    if (!fresh.isPending) setClosed(state);
  };
  const failed = fresh.data !== undefined && fresh.data.state !== 'ready';
  return (
    <Dialog
      visible
      title={t('keys.newPhoneTitle')}
      message={t('keys.newPhoneBody')}
      actions={[
        {
          label: t('keys.restore'),
          onPress: () => {
            later();
            router.push('/backup' as Href);
          },
        },
        {
          label: t('keys.startFresh'),
          variant: 'secondary',
          loading: fresh.isPending,
          onPress: () => fresh.mutate(),
        },
        { label: t('keys.later'), variant: 'ghost', onPress: later },
      ]}
      onDismiss={later}
    >
      {failed ? <Banner tone="error" message={t('keys.startFailed')} /> : null}
    </Dialog>
  );
}
