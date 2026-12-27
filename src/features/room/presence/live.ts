/**
 * V7-6: the one presence channel of the app, and what it says about my partner. It is joined
 * while the app is in front, whichever screen is open, so that "online" means what it says; the
 * chat only reads from here.
 */
import { joinPresence, type PresenceChannel } from './api';
import { mayAnnounceTyping } from './logic';

export type PartnerLive = { spaceId: string | null; online: boolean; recording: boolean };

const AWAY: PartnerLive = { spaceId: null, online: false, recording: false };

let live = AWAY;
let channel: PresenceChannel | null = null;
/** Mine, kept so that a channel joined in the middle of a recording says so. */
let recording = false;
let lastTyped = 0;
const changed = new Set<() => void>();
const typing = new Set<(spaceId: string) => void>();

function set(next: PartnerLive) {
  live = next;
  changed.forEach((listener) => listener());
}

export const partnerLive = () => live;

export function onPartnerLive(listener: () => void): () => void {
  changed.add(listener);
  return () => void changed.delete(listener);
}

export function onPartnerTyping(listener: (spaceId: string) => void): () => void {
  typing.add(listener);
  return () => void typing.delete(listener);
}

/** Joins the Room's channel; returns how to leave it. */
export function connectPresence(
  spaceId: string,
  myId: string,
  partnerId: string,
  share: boolean,
): () => void {
  const joined = joinPresence(spaceId, myId, partnerId, share, {
    onState: (online, theyRecord) => {
      // A channel already left may still report.
      if (channel === joined) set({ spaceId, online, recording: theyRecord });
    },
    onTyping: () => typing.forEach((listener) => listener(spaceId)),
  });
  channel = joined;
  lastTyped = 0;
  if (recording) joined.recording(true);
  return () => {
    joined.leave();
    if (channel !== joined) return;
    channel = null;
    set(AWAY);
  };
}

export function announceTyping(): void {
  const now = Date.now();
  if (!channel || !mayAnnounceTyping(lastTyped, now)) return;
  lastTyped = now;
  channel.typing();
}

export function announceRecording(on: boolean): void {
  recording = on;
  channel?.recording(on);
}
