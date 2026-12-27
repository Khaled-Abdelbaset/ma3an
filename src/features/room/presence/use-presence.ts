import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import {
  announceRecording,
  announceTyping,
  onPartnerLive,
  onPartnerTyping,
  partnerLive,
} from './live';
import { partnerState, TYPING_SHOWN_MS } from './logic';

/**
 * What the open chat shows of my partner ("online", "typing", "recording") and tells of me. The
 * channel itself is `usePresenceLink`'s.
 *
 * `newestFromPartner` is the key of their newest message: a message that arrives ends their
 * "typing" at once.
 */
export function usePresence(spaceId: string, newestFromPartner: string | null) {
  const live = useSyncExternalStore(onPartnerLive, partnerLive);
  /** The newest message there was when "typing" last arrived, or null when not typing. */
  const [typedAfter, setTypedAfter] = useState<{ newest: string | null } | null>(null);
  const newest = useRef(newestFromPartner);
  useEffect(() => {
    newest.current = newestFromPartner;
  }, [newestFromPartner]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = onPartnerTyping((room) => {
      if (room !== spaceId) return;
      setTypedAfter({ newest: newest.current });
      clearTimeout(timer);
      timer = setTimeout(() => setTypedAfter(null), TYPING_SHOWN_MS);
    });
    return () => {
      clearTimeout(timer);
      stop();
      setTypedAfter(null);
    };
  }, [spaceId]);

  const here = live.spaceId === spaceId;
  const typing = here && typedAfter !== null && typedAfter.newest === newestFromPartner;
  return {
    partner: partnerState(here && live.online, typing, here && live.recording),
    typed: announceTyping,
    recording: announceRecording,
  };
}
