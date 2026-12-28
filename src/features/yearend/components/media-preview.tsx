/** Seeing or hearing what was picked, or what is saved. */
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Image } from 'expo-image';
import { useEffect, type ComponentType } from 'react';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/ui';
import { useTranslation } from '@/i18n';

import type { FileKind } from '../types';

function Sound({ uri }: { uri: string }) {
  const { t } = useTranslation();
  const player = useAudioPlayer(uri, { updateInterval: 200 });
  const status = useAudioPlayerStatus(player);
  async function toggle() {
    if (status.playing) return player.pause();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    if (status.didJustFinish || status.currentTime >= status.duration) await player.seekTo(0);
    player.play();
  }
  return (
    <Button
      title={t(status.playing ? 'year.add.pause' : 'year.add.play')}
      icon={status.playing ? 'pause' : 'play'}
      variant="secondary"
      onPress={() => void toggle()}
    />
  );
}

/** Native, so a build made before expo-video was added shows the words only. */
function videoPlayer(): ComponentType<{ uri: string; autoPlay?: boolean }> | null {
  try {
    /* eslint-disable @typescript-eslint/no-require-imports -- optional native module */
    const { VideoView, useVideoPlayer } = require('expo-video') as typeof import('expo-video');
    /* eslint-enable @typescript-eslint/no-require-imports */
    function Video({ uri, autoPlay }: { uri: string; autoPlay?: boolean }) {
      const player = useVideoPlayer(uri);
      useEffect(() => {
        if (autoPlay) player.play();
      }, [player, autoPlay]);
      return <VideoView player={player} style={styles.video} nativeControls />;
    }
    return Video;
  } catch {
    return null;
  }
}
/** Null in a build made before expo-video was added. */
export const VideoClip = videoPlayer();

export function MediaPreview({ uri, kind }: { uri: string; kind: FileKind }) {
  if (kind === 'audio') return <Sound key={uri} uri={uri} />;
  if (kind === 'video') return VideoClip ? <VideoClip key={uri} uri={uri} /> : null;
  return <Image source={{ uri }} style={styles.photo} contentFit="contain" />;
}

const styles = StyleSheet.create({
  photo: { width: '100%', aspectRatio: 1, borderRadius: 16 },
  video: { width: '100%', aspectRatio: 1, borderRadius: 16, overflow: 'hidden' },
});
