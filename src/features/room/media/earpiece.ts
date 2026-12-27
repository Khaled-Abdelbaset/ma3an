/**
 * MA3-322 (V7-15): tells the phone which voice is sounding, so that holding it to the ear moves
 * that voice to the earpiece. The sensor and the routing are in `modules/proximity-audio`.
 */
import { useEffect, useMemo } from 'react';

import { ProximityAudio } from '../../../../modules/proximity-audio';

export type EarpieceNative = {
  start: (player: object) => Promise<void>;
  stop: () => Promise<void>;
};

/** The player the phone is listening for. A voice that lost its turn must not stop the next. */
let owner: object | null = null;

/** Without the native module (an older build) or without the sensor, nothing happens. */
const quietly = (call: () => Promise<void>) => void call().catch(() => undefined);

export function createEarpiece(native: EarpieceNative | null, player: object) {
  const set = (sounding: boolean) => {
    if (!native) return;
    if (sounding) {
      if (owner === player) return;
      owner = player;
      quietly(() => native.start(player));
    } else if (owner === player) {
      owner = null;
      quietly(() => native.stop());
    }
  };
  return { set, release: () => set(false) };
}

export function useEarpiece(player: object, sounding: boolean) {
  const earpiece = useMemo(() => createEarpiece(ProximityAudio, player), [player]);
  useEffect(() => earpiece.release, [earpiece]);
  useEffect(() => earpiece.set(sounding), [earpiece, sounding]);
}
