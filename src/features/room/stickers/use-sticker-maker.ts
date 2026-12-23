import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useRef, useState } from 'react';

import { keepRoomOpen } from '@/features/room-lock/visit';

import { StickerMaker } from '../../../../modules/sticker-maker';
import { newClientId } from '../logic';
import { makerErrorMessage } from './maker-errors';

export type MakerState =
  | { step: 'start'; error: string | null }
  | { step: 'downloading'; progress: number | null }
  | { step: 'making' }
  /** No subject found in `photo`. */
  | { step: 'nothing'; photo: string }
  /** `id` is the sticker's id: the same one however often saving is retried. */
  | { step: 'ready'; sticker: string; id: string };

/**
 * Photo to sticker: pick, fetch the model the first time, cut out. The photo stays on the phone;
 * the finished file sits in the cache until it is saved or thrown away.
 */
export function useStickerMaker() {
  const [state, setState] = useState<MakerState>({ step: 'start', error: null });
  const alive = useRef(true);
  const made = useRef<string | null>(null);

  const discard = useCallback(() => {
    if (made.current) StickerMaker?.discard(made.current);
    made.current = null;
  }, []);

  useEffect(() => {
    alive.current = true;
    const sub = StickerMaker?.addListener('onModelProgress', ({ progress }) => {
      setState((s) => (s.step === 'downloading' ? { step: 'downloading', progress } : s));
    });
    return () => {
      alive.current = false;
      sub?.remove();
      discard();
    };
  }, [discard]);

  const make = useCallback(async (photo: string, wholePhoto: boolean) => {
    if (!StickerMaker) return;
    try {
      if (!wholePhoto) {
        setState({ step: 'downloading', progress: null });
        await StickerMaker.ensureModel();
      }
      if (!alive.current) return;
      setState({ step: 'making' });
      const result = await StickerMaker.make(photo, wholePhoto);
      if (!alive.current) {
        if (result.found) StickerMaker.discard(result.uri);
        return;
      }
      if (result.found) {
        made.current = result.uri;
        setState({ step: 'ready', sticker: result.uri, id: newClientId() });
      } else {
        setState({ step: 'nothing', photo });
      }
    } catch (e) {
      if (alive.current) setState({ step: 'start', error: makerErrorMessage(e) });
    }
  }, []);

  const pick = useCallback(async () => {
    try {
      // The picker is a system window: choosing a photo does not leave the Room (MA3-322).
      const picked = await keepRoomOpen(() =>
        ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 }),
      );
      const uri = picked.canceled ? undefined : picked.assets[0]?.uri;
      if (!uri || !alive.current) return;
      discard();
      await make(uri, false);
    } catch (e) {
      if (alive.current) setState({ step: 'start', error: makerErrorMessage(e) });
    }
  }, [discard, make]);

  return {
    state,
    pick,
    wholePhoto: useCallback((photo: string) => void make(photo, true), [make]),
  };
}
