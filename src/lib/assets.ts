/**
 * Typed registry for animation, sticker and sound assets.
 *
 * Metro needs static `require()` calls, so each asset is registered by hand in
 * `src/lib/assetRegistry.ts`; this file holds only the types and pure helpers so they
 * are easy to test. Every registered file must also have a row in `assets/LICENSES.md`
 * (see `docs/ASSETS.md`).
 */

export type AssetKind = 'lottie' | 'sticker' | 'sound';

/** What `require('...')` returns in Metro. */
export type AssetSource = number;

export interface AssetEntry {
  kind: AssetKind;
  /** File name without folder, e.g. 'checkmark.json'. Must match the LICENSES.md row. */
  file: string;
  source: AssetSource;
  /** Lottie only: progress (0..1) to show when motion is reduced. Defaults to the last frame. */
  posterProgress?: number;
}

export type AssetRegistry = Readonly<Record<string, AssetEntry>>;

/** Lottie files should stay under this size (target from the design spec). */
export const LOTTIE_BUDGET_BYTES = 100 * 1024;

const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Checks names (kebab-case) and poster progress, then returns the registry unchanged. */
export function defineAssets<T extends AssetRegistry>(registry: T): T {
  for (const [name, entry] of Object.entries(registry)) {
    if (!NAME.test(name)) throw new Error(`Asset name must be kebab-case: ${name}`);
    const p = entry.posterProgress;
    if (p !== undefined && !(p >= 0 && p <= 1)) {
      throw new Error(`posterProgress of ${name} must be between 0 and 1`);
    }
  }
  return registry;
}

/** Returns the entry, or throws when the name is unknown or has another kind. */
export function getAsset(registry: AssetRegistry, kind: AssetKind, name: string): AssetEntry {
  const entry = registry[name];
  if (!entry || entry.kind !== kind) throw new Error(`Unknown ${kind} asset: ${name}`);
  return entry;
}

export interface LottiePlayback {
  autoPlay: boolean;
  loop: false;
  /** Fixed frame to show; undefined means the animation drives its own progress. */
  progress?: number;
}

/**
 * Plays once and rests on the last frame. With reduced motion it does not play at all
 * and shows the poster frame instead.
 */
export function lottiePlayback(entry: AssetEntry, reducedMotion: boolean): LottiePlayback {
  if (reducedMotion) return { autoPlay: false, loop: false, progress: entry.posterProgress ?? 1 };
  return { autoPlay: true, loop: false };
}
