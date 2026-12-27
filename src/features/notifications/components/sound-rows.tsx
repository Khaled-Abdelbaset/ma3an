import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { Banner, Dialog, FormSection, Icon, ListRow } from '@/components/ui';
import { useTranslation } from '@/i18n/use-translation';

import { NotificationSound, type PickedSound } from '../../../../modules/notification-sound';
import { changeSounds } from '../sound-change';
import { canChooseSounds, loadSounds } from '../sound-store';
import { effectiveSound, pickerCurrent, type SoundSettings } from '../sounds';

/**
 * V6-12: this phone's notification sound, and the Room's own. The list of sounds is Android's
 * picker. Hidden in a build made before the native module. Room settings show the Room's alone.
 */
export function SoundRows({ roomOnly = false }: { roomOnly?: boolean }) {
  const { t } = useTranslation();
  const [sounds, setSounds] = useState<SoundSettings | null>(null);
  const [roomMenu, setRoomMenu] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (canChooseSounds()) void loadSounds().then(setSounds);
    }, []),
  );

  if (!sounds) return null;

  function describe(sound: PickedSound): string {
    if (sound.kind === 'default') return t('sounds.default');
    if (sound.kind === 'silent') return t('sounds.silent');
    return sound.title || t('sounds.chosen');
  }

  async function change(next: SoundSettings) {
    setFailed(false);
    if (await changeSounds(next)) setSounds(next);
    else setFailed(true);
  }

  async function pick(scope: 'app' | 'room') {
    if (!sounds || !NotificationSound || busy.current) return;
    busy.current = true;
    try {
      const picked = await NotificationSound.pick(
        t(scope === 'app' ? 'sounds.app' : 'sounds.room'),
        pickerCurrent(effectiveSound(sounds, scope)),
      );
      if (picked) await change({ ...sounds, [scope]: picked });
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
    }
  }

  async function followApp() {
    if (!sounds || busy.current) return;
    busy.current = true;
    try {
      await change({ ...sounds, room: null });
    } finally {
      busy.current = false;
    }
  }

  const chevron = <Icon name="chevron-right" color="textSecondary" />;
  return (
    <FormSection title={t('sounds.title')} description={t('sounds.hint')}>
      {roomOnly ? null : (
        <ListRow
          title={t('sounds.app')}
          subtitle={describe(sounds.app)}
          height={64}
          trailing={chevron}
          onPress={() => void pick('app')}
        />
      )}
      <ListRow
        title={t('sounds.room')}
        subtitle={sounds.room ? describe(sounds.room) : t('sounds.sameAsApp')}
        height={64}
        trailing={chevron}
        onPress={() => (sounds.room ? setRoomMenu(true) : void pick('room'))}
      />
      {failed ? <Banner tone="error" message={t('sounds.failed')} /> : null}
      <Dialog
        visible={roomMenu}
        title={t('sounds.room')}
        onDismiss={() => setRoomMenu(false)}
        actions={[
          {
            label: t('sounds.choose'),
            onPress: () => {
              setRoomMenu(false);
              void pick('room');
            },
          },
          {
            label: t('sounds.useApp'),
            variant: 'secondary',
            onPress: () => {
              setRoomMenu(false);
              void followApp();
            },
          },
          { label: t('common.cancel'), variant: 'ghost', onPress: () => setRoomMenu(false) },
        ]}
      />
    </FormSection>
  );
}
