import { setAudioModeAsync, useAudioPlayer, type AudioPlayer } from 'expo-audio';
import { useEffect } from 'react';

import type { Media } from '../types';

const LOUD = 0.6;
const QUIET = 0.06;

/** The player is the library's own mutable object, so it is set from outside the component. */
function tune(player: AudioPlayer, muted: boolean, ducked: boolean) {
  player.loop = true;
  player.volume = ducked ? QUIET : LOUD;
  if (muted) player.pause();
  else player.play();
}

/** The year's song under the report, lowered while a voice or a video speaks. Draws nothing. */
export function Soundtrack({
  source,
  muted,
  ducked,
}: {
  source: Media;
  muted: boolean;
  ducked: boolean;
}) {
  const player = useAudioPlayer(source);

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
  }, []);
  useEffect(() => {
    tune(player, muted, ducked);
  }, [player, muted, ducked]);

  return null;
}
