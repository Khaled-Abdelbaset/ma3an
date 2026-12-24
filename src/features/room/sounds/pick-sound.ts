import { createAudioPlayer } from 'expo-audio';

import { newClientId } from '../logic';
import {
  SOUND_MAX_BYTES,
  sniffFormat,
  soundProblem,
  type SoundProblem,
  type SoundTake,
} from './logic';

const READ_TIMEOUT_MS = 6000;

/** The length of an audio file in milliseconds; throws when the phone cannot play it. */
async function readDuration(uri: string): Promise<number> {
  const player = createAudioPlayer({ uri });
  try {
    const until = Date.now() + READ_TIMEOUT_MS;
    while (Date.now() < until) {
      const { isLoaded, duration } = player;
      if (isLoaded && Number.isFinite(duration) && duration > 0) return Math.round(duration * 1000);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error('unreadable');
  } finally {
    player.remove();
  }
}

/**
 * Chooses an audio file from the phone and checks it here, before anything is uploaded. Null when
 * the person cancels; throws when the file cannot be read, or in a build without the file picker.
 */
export async function pickSound(): Promise<SoundTake | { problem: SoundProblem } | null> {
  // A native module: loaded on use, so a build made before it was added still opens the Room.
  const { getDocumentAsync } = await import('expo-document-picker');
  const picked = await getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true });
  const asset = picked.canceled ? undefined : picked.assets[0];
  if (!asset) return null;

  // A whole album is refused by its size, without reading it into memory.
  if (asset.size !== undefined && asset.size > SOUND_MAX_BYTES) {
    const durationMs = await readDuration(asset.uri).catch(() => 0);
    return { problem: soundProblem({ bytes: asset.size, durationMs, format: 'mp3' }) ?? 'tooBig' };
  }
  const data = await (await fetch(asset.uri)).arrayBuffer();
  const format = sniffFormat(new Uint8Array(data, 0, Math.min(16, data.byteLength)));
  if (format === null) return { problem: 'type' };
  const durationMs = await readDuration(asset.uri);
  const problem = soundProblem({ bytes: data.byteLength, durationMs, format });
  if (problem) return { problem };
  return {
    id: newClientId(),
    uri: asset.uri,
    format,
    bytes: data.byteLength,
    durationMs,
    waveform: [],
  };
}
