import {
  AudioQuality,
  IOSOutputFormat,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from 'expo-audio';
import { useEffect, useRef, useState } from 'react';

import { t } from '@/i18n';

import { loudness, toBars, type LocalVoice } from './logic';

/** Mono AAC at 32 kbps: two minutes are about half a megabyte. */
export const VOICE_RECORDING: RecordingOptions = {
  extension: '.m4a',
  sampleRate: 22050,
  numberOfChannels: 1,
  bitRate: 32000,
  isMeteringEnabled: true,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.MEDIUM },
  web: {},
};

export type Recorded = LocalVoice & { bytes: number };

type Limits = { minMs: number; maxMs: number; maxBytes: number };

/**
 * One recording at a time, that stops by itself at `maxMs`. The microphone is asked for on the
 * first start, never before.
 */
export function useRecording(
  { minMs, maxMs, maxBytes }: Limits,
  onDone: (recorded: Recorded) => void,
) {
  const recorder = useAudioRecorder(VOICE_RECORDING);
  const status = useAudioRecorderState(recorder, 100);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);
  const samples = useRef<number[]>([]);
  const length = useRef(0);

  useEffect(() => {
    if (!recording || !status.isRecording) return;
    length.current = status.durationMillis;
    samples.current.push(loudness(status.metering ?? -60));
  }, [recording, status]);

  // Leaving gives the speaker back to normal.
  useEffect(
    () => () => {
      void setAudioModeAsync({ allowsRecording: false });
    },
    [],
  );

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setDenied(true);
        return;
      }
      setDenied(false);
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      samples.current = [];
      length.current = 0;
      recorder.record();
      setRecording(true);
    } catch {
      setError(t('media.err.record'));
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    setRecording(false);
    setBusy(true);
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      const uri = recorder.uri;
      if (!uri) throw new Error('no file');
      const durationMs = Math.min(Math.round(length.current), maxMs);
      if (durationMs < minMs) return setError(t('media.err.tooShort'));
      const bytes = (await (await fetch(uri)).arrayBuffer()).byteLength;
      if (bytes > maxBytes) return setError(t('media.err.tooLarge'));
      onDone({ uri, durationMs, waveform: toBars(samples.current), bytes });
    } catch {
      setError(t('media.err.record'));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!recording) return;
    const timer = setTimeout(() => void stop(), maxMs);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one timer for each recording
  }, [recording]);

  return {
    recording,
    busy,
    error,
    denied,
    elapsedMs: status.durationMillis,
    level: loudness(status.metering ?? -60),
    start,
    stop,
  };
}
