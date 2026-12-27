import AsyncStorage from '@react-native-async-storage/async-storage';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useState } from 'react';

const NIGHT = require('../../../../assets/sounds/forest-night.wav');
const DAY = require('../../../../assets/sounds/forest-day.wav');
const LEAF = require('../../../../assets/sounds/new-leaf.wav');

export const MUTED_KEY = 'memories.forest.muted';
const QUIET = 0.3;

/**
 * V6-14: the forest's sounds. Quiet, silenced by their own button (remembered on this phone), and
 * not played while the phone's ringer is on silent or vibrate. They play over the person's music
 * without stopping it.
 */
export function useForestSound({ night, active }: { night: boolean; active: boolean }) {
  const ambience = useAudioPlayer(night ? NIGHT : DAY);
  const leaf = useAudioPlayer(LEAF);
  // Null until the saved choice is read, so a muted forest never starts with a sound.
  const [muted, setMuted] = useState<boolean | null>(null);

  useEffect(() => {
    void AsyncStorage.getItem(MUTED_KEY).then(
      (saved) => setMuted(saved === '1'),
      () => setMuted(false),
    );
  }, []);

  const playing = active && muted === false;

  useEffect(() => {
    if (!playing) return;
    let live = true;
    void setAudioModeAsync({
      playsInSilentMode: false,
      interruptionMode: 'mixWithOthers',
      allowsRecording: false,
    }).then(() => {
      if (!live) return;
      ambience.loop = true;
      ambience.volume = QUIET;
      leaf.volume = QUIET;
      ambience.play();
    });
    return () => {
      live = false;
      try {
        ambience.pause();
      } catch {
        // The screen is closing and the player is already gone.
      }
      // As the Room's voice notes and sounds expect it.
      void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
    };
  }, [playing, ambience, leaf]);

  const rustle = useCallback(() => {
    if (!playing) return;
    void leaf.seekTo(0);
    leaf.play();
  }, [playing, leaf]);

  const toggle = useCallback(() => {
    const next = !muted;
    setMuted(next);
    void AsyncStorage.setItem(MUTED_KEY, next ? '1' : '0');
  }, [muted]);

  return { muted: muted === true, toggle, rustle };
}
