import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BottomSheet, Button, Dialog } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import type { LocalPhoto, LocalVoice } from '../logic';
import { pickPhoto, takePhoto } from '../pick-photo';
import { VoiceRecorder } from './voice-recorder';

export type ComposerSheet = 'camera' | 'voice';

/** What the camera and the mic of the message bar open. */
export function ComposerSheets({
  sheet,
  onClose,
  onPhoto,
  onVoice,
}: {
  sheet: ComposerSheet | null;
  onClose: () => void;
  onPhoto: (photo: LocalPhoto) => void;
  onVoice: (voice: LocalVoice) => void;
}) {
  const { t } = useTranslation();
  const [error, setError] = useState<string | null>(null);
  /** A recording is running, or waits to be sent. */
  const [unsent, setUnsent] = useState(false);

  async function photo(from: () => Promise<LocalPhoto | null>) {
    onClose();
    try {
      const picked = await from();
      if (picked) onPhoto(picked);
    } catch (e) {
      const reason = e instanceof Error ? e.message : '';
      setError(
        t(
          reason === 'too_large'
            ? 'media.err.tooLarge'
            : reason === 'camera_denied'
              ? 'media.camera.denied'
              : 'media.err.photo',
        ),
      );
    }
  }

  return (
    <>
      <BottomSheet
        visible={sheet !== null}
        onDismiss={onClose}
        keepOnSwipe={sheet === 'voice' && unsent}
        accessibilityLabel={t(sheet === 'voice' ? 'media.voice.title' : 'media.camera.open')}
      >
        {sheet === 'camera' ? (
          <View style={styles.list}>
            <Button
              title={t('media.camera.take')}
              icon="camera-outline"
              onPress={() => void photo(takePhoto)}
            />
            <Button
              title={t('media.camera.choose')}
              icon="image-outline"
              variant="secondary"
              onPress={() => void photo(pickPhoto)}
            />
          </View>
        ) : sheet === 'voice' ? (
          <VoiceRecorder
            onUnsent={setUnsent}
            onSend={(voice) => {
              onClose();
              onVoice(voice);
            }}
          />
        ) : null}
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

const styles = StyleSheet.create({ list: { gap: Spacing.two } });
