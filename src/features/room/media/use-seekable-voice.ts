import { File, Paths } from 'expo-file-system';
import { useEffect, useState } from 'react';

import { discardRecording } from '@/features/secret/voice-file';

import { adtsToMp4 } from './adts-to-mp4';

let copies = 0;

async function read(uri: string): Promise<Uint8Array> {
  if (uri.startsWith('file:')) return new File(uri).bytes();
  const response = await fetch(uri);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

/**
 * The voice note as a file the player can seek in (see `adts-to-mp4.ts`); null while it is being
 * made. The copy lives in the app's cache only while the note is mounted. If anything goes wrong
 * the note itself is played, which works but cannot jump.
 */
export function useSeekableVoice(uri: string): string | null {
  const [made, setMade] = useState<{ from: string; to: string } | null>(null);

  useEffect(() => {
    let left = false;
    let copy: string | null = null;
    void (async () => {
      let to = uri;
      try {
        const mp4 = adtsToMp4(await read(uri));
        if (left) return;
        if (mp4) {
          const file = new File(Paths.cache, `voice-${Date.now()}-${++copies}.m4a`);
          copy = file.uri;
          file.create({ overwrite: true });
          file.write(mp4);
          to = file.uri;
        }
      } catch {
        to = uri;
      }
      if (!left) setMade({ from: uri, to });
    })();
    return () => {
      left = true;
      if (copy) discardRecording(copy);
    };
  }, [uri]);

  return made?.from === uri ? made.to : null;
}
