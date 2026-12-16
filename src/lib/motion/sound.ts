import { assets } from '../assetRegistry';
import type { AssetEntry } from '../assets';
import { getMotionPreferences } from './settings';

/** The part of `expo-audio` the facade uses. */
export type AudioPlayerLike = {
  play: () => void;
  seekTo: (seconds: number) => Promise<void> | void;
  remove?: () => void;
};
export type AudioModule = {
  createAudioPlayer: (source: number) => AudioPlayerLike;
};

export type SoundDeps = {
  loadModule: () => AudioModule | null;
  /** The registered sound called `name`, or undefined. */
  getSound: (name: string) => AssetEntry | undefined;
  isEnabled: () => boolean;
};

export type SoundFacade = {
  /** Plays a registered short sound. Silent when sounds are off, the name is unknown or the module is missing. */
  play: (name: string) => void;
  /** Frees every cached player (call when leaving a screen that played many sounds). */
  release: () => void;
};

/**
 * Builds the sound facade. Sounds are off by default (the switch lives in `settings.ts`), the
 * module is required lazily, and one player per sound is kept and rewound, so a rapid repeat
 * restarts the clip instead of stacking players. Never throws.
 */
export function createSound(deps: SoundDeps): SoundFacade {
  let mod: AudioModule | null | undefined;
  const players = new Map<string, AudioPlayerLike>();

  const audio = () => {
    if (mod === undefined) {
      try {
        mod = deps.loadModule();
      } catch {
        mod = null;
      }
    }
    return mod;
  };

  return {
    play(name) {
      if (!deps.isEnabled()) return;
      const entry = deps.getSound(name);
      if (!entry || entry.kind !== 'sound') return;
      const m = audio();
      if (!m) return;
      try {
        let player = players.get(name);
        if (!player) {
          player = m.createAudioPlayer(entry.source);
          players.set(name, player);
        }
        void Promise.resolve(player.seekTo(0)).catch(() => {});
        player.play();
      } catch {
        // A sound that fails to play is not worth an error.
      }
    },
    release() {
      players.forEach((player) => {
        try {
          player.remove?.();
        } catch {
          // Already gone.
        }
      });
      players.clear();
    },
  };
}

/** UI sounds for the whole app. The registry is empty until the first licensed sound is added. */
export const sound: SoundFacade = createSound({
  loadModule: () => {
    // Lazy on purpose: keeps builds without `expo-audio` working.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-audio') as AudioModule;
  },
  getSound: (name) => (assets as Record<string, AssetEntry>)[name],
  isEnabled: () => getMotionPreferences().sounds,
});
