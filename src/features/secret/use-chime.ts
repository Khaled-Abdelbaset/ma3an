import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useCallback } from 'react';

import { assets } from '@/lib/assetRegistry';

/**
 * The soft sound of a secret opening. A phone on silent or vibrate stays silent (the audio mode
 * says so on Android too), and music that is playing goes on under it.
 */
export function useChime(): () => void {
  const player = useAudioPlayer(assets['secret-open'].source);
  return useCallback(() => {
    setAudioModeAsync({
      playsInSilentMode: false,
      interruptionMode: 'mixWithOthers',
      allowsRecording: false,
    })
      .then(() => player.play())
      // A sound that fails to play is not worth an error.
      .catch(() => undefined);
  }, [player]);
}
