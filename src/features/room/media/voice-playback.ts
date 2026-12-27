/**
 * Who is allowed to sound: one voice at a time, as in other chat apps. It knows nothing about
 * `expo-audio` beyond the few calls below, so it can be tested without a device.
 */
import { useEffect, useMemo } from 'react';

export type VoicePort = {
  currentTime: number;
  play: () => void;
  pause: () => void;
  seekTo: (seconds: number) => Promise<void>;
};

/**
 * How far into a note a tap on its bars points, 0 to 1. `x` is from the left edge; the bars start
 * at the right in right-to-left. Never the very end, which would only finish the note.
 */
export function seekShare(x: number, width: number, rtl: boolean): number {
  if (width <= 0) return 0;
  const share = (rtl ? width - x : x) / width;
  return Math.min(0.98, Math.max(0, share));
}

/** Pauses the voice that last asked to play; null when none is left. */
let pauseCurrent: (() => void) | null = null;

export function createVoiceControl(player: VoicePort) {
  const pause = () => player.pause();
  const claim = () => {
    if (pauseCurrent !== pause) pauseCurrent?.();
    pauseCurrent = pause;
  };
  return {
    /** From where it stopped; a note left at its very end starts over. */
    play(totalSeconds: number) {
      claim();
      if (totalSeconds > 0 && player.currentTime >= totalSeconds - 0.1) void player.seekTo(0);
      player.play();
    },
    pause,
    /** To the point that was tapped, and on from there. */
    jump(seconds: number) {
      claim();
      void player.seekTo(seconds);
      player.play();
    },
    finished() {
      // Android still means to play when a note ends, so rewinding alone would start it over.
      pause();
      void player.seekTo(0);
    },
    /** The player is going away: it must not be called again. */
    release() {
      if (pauseCurrent === pause) pauseCurrent = null;
    },
  };
}

export function useVoiceControl(player: VoicePort) {
  const control = useMemo(() => createVoiceControl(player), [player]);
  useEffect(() => control.release, [control]);
  return control;
}
