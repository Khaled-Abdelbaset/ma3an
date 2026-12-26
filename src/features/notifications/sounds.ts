// Pure rules of the notification sounds (V6-12): what a person chose on this phone, and the tag
// that names the Android channel playing it.
import type { PickedSound } from '../../../modules/notification-sound';

import type { SoundScope, SoundTags } from './channels';

/** `room` null follows the app's sound. */
export type SoundSettings = { app: PickedSound; room: PickedSound | null };

export const DEFAULT_SOUNDS: SoundSettings = { app: { kind: 'default' }, room: null };

/** FNV-1a: short, and the same sound always gets the same channel id. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function soundTag(sound: PickedSound): string {
  if (sound.kind === 'default') return '';
  return sound.kind === 'silent' ? 'silent' : `s${hash(sound.uri)}`;
}

export function effectiveSound(settings: SoundSettings, scope: SoundScope): PickedSound {
  return scope === 'room' ? (settings.room ?? settings.app) : settings.app;
}

export function soundTags(settings: SoundSettings): Required<SoundTags> & Record<string, string> {
  return {
    app_sound: soundTag(effectiveSound(settings, 'app')),
    room_sound: soundTag(effectiveSound(settings, 'room')),
  };
}

/** What the picker should show as chosen: null is the default sound, "" silent. */
export function pickerCurrent(sound: PickedSound): string | null {
  if (sound.kind === 'default') return null;
  return sound.kind === 'silent' ? '' : sound.uri;
}

function isSound(value: unknown): value is PickedSound {
  const sound = value as { kind?: unknown; uri?: unknown; title?: unknown } | null;
  if (sound?.kind === 'default' || sound?.kind === 'silent') return true;
  return (
    sound?.kind === 'sound' && typeof sound.uri === 'string' && typeof sound.title === 'string'
  );
}

export function parseSounds(raw: string | null): SoundSettings {
  try {
    const value = JSON.parse(raw ?? 'null') as { app?: unknown; room?: unknown } | null;
    return {
      app: isSound(value?.app) ? value.app : DEFAULT_SOUNDS.app,
      room: isSound(value?.room) ? value.room : null,
    };
  } catch {
    return DEFAULT_SOUNDS;
  }
}
