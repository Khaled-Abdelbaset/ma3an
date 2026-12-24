import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';

import { AppText, BottomSheet, Button, Dialog, Icon, IconButton } from '@/components/ui';
import { MinTarget, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import { SOUND_IDS, type LocalPhoto, type LocalVoice, type SoundId } from '../logic';
import { pickPhoto } from '../pick-photo';
import { SoundButton } from './sound-button';
import { VoiceRecorder } from './voice-recorder';

type Props = {
  spaceId: string;
  disabled: boolean;
  onPhoto: (photo: LocalPhoto) => void;
  onVoice: (voice: LocalVoice) => void;
  onSound: (sound: SoundId) => void;
};

type Step = 'menu' | 'voice' | 'sound';

/** The button beside the text box: a photo, a voice note, a little sound, or the space used. */
export function AttachButton({ spaceId, disabled, onPhoto, onVoice, onSound }: Props) {
  const router = useRouter();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>('menu');
  const [error, setError] = useState<string | null>(null);

  function show() {
    Keyboard.dismiss();
    setStep('menu');
    setOpen(true);
  }

  async function photo() {
    setOpen(false);
    try {
      const picked = await pickPhoto();
      if (picked) onPhoto(picked);
    } catch (e) {
      const tooLarge = e instanceof Error && e.message === 'too_large';
      setError(t(tooLarge ? 'media.err.tooLarge' : 'media.err.photo'));
    }
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('media.attach')}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={show}
        style={[styles.button, disabled && styles.off]}
      >
        <Icon name="plus-circle-outline" size={26} color="textSecondary" />
      </Pressable>
      <BottomSheet
        visible={open}
        onDismiss={() => setOpen(false)}
        accessibilityLabel={t('media.attach')}
      >
        {!open ? null : step === 'menu' ? (
          <View style={styles.list}>
            <Button title={t('media.menu.photo')} icon="image-outline" onPress={photo} />
            <Button
              title={t('media.menu.voice')}
              icon="microphone-outline"
              variant="secondary"
              onPress={() => setStep('voice')}
            />
            <Button
              title={t('media.menu.sound')}
              icon="music-note-outline"
              variant="secondary"
              onPress={() => setStep('sound')}
            />
            <Button
              title={t('media.menu.storage')}
              icon="chart-donut"
              variant="ghost"
              onPress={() => {
                setOpen(false);
                router.push(`/spaces/${spaceId}/room-storage` as Href);
              }}
            />
          </View>
        ) : step === 'voice' ? (
          <VoiceRecorder
            onSend={(voice) => {
              setOpen(false);
              onVoice(voice);
            }}
          />
        ) : (
          <View style={styles.list}>
            <AppText variant="heading" accessibilityRole="header">
              {t('media.menu.sound')}
            </AppText>
            <AppText color="textSecondary">{t('media.sound.hint')}</AppText>
            {SOUND_IDS.map((sound) => (
              <View key={sound} style={styles.sound}>
                <View style={styles.flex}>
                  <SoundButton sound={sound} />
                </View>
                <IconButton
                  icon="send"
                  size={22}
                  tone="primary"
                  accessibilityLabel={t('media.sound.send', { name: t(`media.sound.${sound}`) })}
                  onPress={() => {
                    setOpen(false);
                    onSound(sound);
                  }}
                />
              </View>
            ))}
          </View>
        )}
      </BottomSheet>
      <Dialog
        visible={error !== null}
        title={t('room.actionFailed')}
        message={error ?? undefined}
        actions={[{ label: t('room.ok'), onPress: () => setError(null) }]}
        onDismiss={() => setError(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    width: MinTarget,
    height: MinTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.4 },
  list: { gap: Spacing.two },
  sound: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
});
