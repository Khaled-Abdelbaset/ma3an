import { useCallback, useEffect, useRef, useState } from 'react';

import { useConsents } from '@/features/privacy/use-consents';

import { joinPresence, type PresenceChannel } from './api';
import { mayAnnounceTyping, partnerState, TYPING_SHOWN_MS } from './logic';

/**
 * "Here now" and "typing" for the open chat. The channel exists only while the chat is being
 * seen. My own presence is shared only while "Show when you are online or typing" is on, which it
 * is not until I switch it on.
 *
 * `newestFromPartner` is the key of their newest message: a message that arrives ends their
 * "typing" at once.
 */
export function usePresence(
  spaceId: string,
  userId: string | undefined,
  partnerId: string | undefined,
  active: boolean,
  newestFromPartner: string | null,
) {
  const share = useConsents().consents.presence_visible;
  const [here, setHere] = useState(false);
  /** The newest message there was when "typing" last arrived, or null when not typing. */
  const [typedAfter, setTypedAfter] = useState<{ newest: string | null } | null>(null);
  const newest = useRef(newestFromPartner);
  useEffect(() => {
    newest.current = newestFromPartner;
  }, [newestFromPartner]);
  const channel = useRef<PresenceChannel | null>(null);
  const lastSent = useRef(0);

  useEffect(() => {
    if (!active || !userId || !partnerId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const joined = joinPresence(spaceId, userId, partnerId, share, {
      onHere: setHere,
      onTyping: () => {
        setTypedAfter({ newest: newest.current });
        clearTimeout(timer);
        timer = setTimeout(() => setTypedAfter(null), TYPING_SHOWN_MS);
      },
    });
    channel.current = joined;
    lastSent.current = 0;
    return () => {
      clearTimeout(timer);
      channel.current = null;
      joined.leave();
      setHere(false);
      setTypedAfter(null);
    };
  }, [spaceId, userId, partnerId, active, share]);

  const typed = useCallback(() => {
    const now = Date.now();
    if (!channel.current || !mayAnnounceTyping(lastSent.current, now)) return;
    lastSent.current = now;
    channel.current.typing();
  }, []);

  const typing = typedAfter !== null && typedAfter.newest === newestFromPartner;
  return { partner: partnerState(here, typing), typed };
}
