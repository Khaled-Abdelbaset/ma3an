import {
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  type RecordingOptions,
} from 'expo-audio';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { discardRecording } from '@/features/secret/voice-file';
import { haptic } from '@/lib/motion';

import { VOICE_MAX_BYTES, VOICE_MAX_MS, VOICE_MIN_MS, type LocalVoice } from './logic';
import { VOICE_RECORDING } from './use-recording';
import { createVoiceNote, TICK_MS, type VoiceDeps } from './voice-note';

const LIMITS = { minMs: VOICE_MIN_MS, maxMs: VOICE_MAX_MS, maxBytes: VOICE_MAX_BYTES };
/**
 * ADTS, not MP4: an MP4 file cannot be played before it is closed, and a closed one cannot be
 * continued. ADTS frames stand on their own, so a paused recording can be heard and then go on.
 * It is still uploaded as `.m4a`; the player reads the content, not the name.
 */
const NOTE_RECORDING: RecordingOptions = {
  ...VOICE_RECORDING,
  extension: '.aac',
  android: { outputFormat: 'aac_adts', audioEncoder: 'aac' },
};
/** How long a gentle hint stays. */
const HINT_MS = 4000;

const FEEL = {
  start: haptic.tap,
  lock: haptic.heavy,
  cancel: haptic.warning,
  send: haptic.success,
  limit: haptic.warning,
} satisfies Record<Parameters<VoiceDeps['feel']>[0], () => void>;

/** The message bar's voice note on the real microphone (see `voice-note.ts`). */
export function useVoiceNote(onSend: (voice: LocalVoice) => void) {
  const recorder = useAudioRecorder(NOTE_RECORDING);
  const [sender] = useState(() => {
    let current = onSend;
    return {
      set: (next: (voice: LocalVoice) => void) => {
        current = next;
      },
      send: (voice: LocalVoice) => current(voice),
    };
  });
  const [note] = useState(() =>
    createVoiceNote(
      {
        permission: {
          get: async () => (await getRecordingPermissionsAsync()).granted,
          request: async () => (await requestRecordingPermissionsAsync()).granted,
        },
        recorder: {
          prepare: () => recorder.prepareToRecordAsync(),
          record: () => recorder.record(),
          pause: () => recorder.pause(),
          stop: () => recorder.stop(),
          status: () => {
            // The size is there on Android, though the type does not say so.
            const status = recorder.getStatus() as ReturnType<typeof recorder.getStatus> & {
              fileSize?: number;
            };
            return {
              durationMs: status.durationMillis,
              bytes: status.fileSize ?? 0,
              db: status.metering ?? -60,
              uri: recorder.uri,
            };
          },
        },
        audioMode: (recording) =>
          setAudioModeAsync(
            recording
              ? { allowsRecording: true, playsInSilentMode: true }
              : { allowsRecording: false },
          ),
        size: async (uri) => (await (await fetch(uri)).arrayBuffer()).byteLength,
        discard: discardRecording,
        send: sender.send,
        feel: (moment) => FEEL[moment](),
        now: () => Date.now(),
      },
      LIMITS,
    ),
  );
  const state = useSyncExternalStore(note.subscribe, note.getState);

  useEffect(() => {
    sender.set(onSend);
  }, [sender, onSend]);

  const running = state.ready && (state.phase === 'holding' || state.phase === 'locked');
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => void note.tick(), TICK_MS);
    return () => clearInterval(timer);
  }, [note, running]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', () => void note.interrupted());
    return () => sub.remove();
  }, [note]);

  useEffect(() => {
    if (!state.hint) return;
    const timer = setTimeout(() => note.dismiss(), HINT_MS);
    return () => clearTimeout(timer);
  }, [note, state.hint]);

  // Leaving the chat drops the recording and gives the speaker back.
  useEffect(
    () => () => {
      note.dispose();
      void setAudioModeAsync({ allowsRecording: false });
    },
    [note],
  );

  return { state, note };
}
