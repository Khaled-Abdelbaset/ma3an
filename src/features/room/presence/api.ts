import type { RealtimeChannel } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

import { isHere, isRecording, presenceTopic } from './logic';

/**
 * Leaving a channel takes a moment, and asking for the same name meanwhile would hand back the
 * old one. So the next join waits for the last leave.
 */
let leaving: Promise<unknown> = Promise.resolve();

export type PresenceChannel = {
  /** "I am typing." Does nothing when I do not share my presence. */
  typing: () => void;
  /** "I am recording a voice message", or no longer. Silent like `typing`. */
  recording: (on: boolean) => void;
  leave: () => void;
};

/**
 * Joins the Room's private presence channel. Nothing is written to the database. With `share` off
 * the phone only listens: it is not tracked and sends nothing, and the database would refuse it
 * anyway.
 */
export function joinPresence(
  spaceId: string,
  myId: string,
  partnerId: string,
  share: boolean,
  handlers: { onState: (online: boolean, recording: boolean) => void; onTyping: () => void },
): PresenceChannel {
  let channel: RealtimeChannel | null = null;
  let ready = false;
  let left = false;
  let recording = false;
  const track = () => {
    if (share && ready && channel) void channel.track({ recording });
  };

  void leaving.then(() => {
    if (left) return;
    const joined = supabase.channel(presenceTopic(spaceId), {
      config: { private: true, presence: { key: myId } },
    });
    channel = joined;
    joined
      .on('presence', { event: 'sync' }, () => {
        const state = joined.presenceState();
        handlers.onState(isHere(state, partnerId), isRecording(state, partnerId));
      })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (payload?.from === partnerId) handlers.onTyping();
      })
      .subscribe((status) => {
        ready = status === 'SUBSCRIBED';
        track();
        if (!ready) handlers.onState(false, false);
      });
  });

  return {
    typing: () => {
      // Before the join, `send` would fall back to a web request: skip it.
      if (!share || !ready || !channel) return;
      void channel.send({ type: 'broadcast', event: 'typing', payload: { from: myId } });
    },
    recording: (on) => {
      recording = on;
      track();
    },
    leave: () => {
      left = true;
      ready = false;
      const old = channel;
      if (old) leaving = leaving.then(() => supabase.removeChannel(old)).catch(() => {});
    },
  };
}
