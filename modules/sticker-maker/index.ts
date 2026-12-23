import { requireOptionalNativeModule, type NativeModule } from 'expo';

export type MadeSticker = { found: true; uri: string; bytes: number } | { found: false };

/**
 * A picture the keyboard sent into the text box `target`, already a sticker file (`uri`), or the
 * reason it could not be read. `hash` is of the picture as the keyboard sent it.
 */
export type KeyboardImage = { target: number } & (
  { uri: string; bytes: number; hash: string; error?: undefined } | { error: string }
);

export declare class StickerMakerModule extends NativeModule<{
  onModelProgress: (event: { progress: number }) => void;
  onKeyboardImage: (event: KeyboardImage) => void;
}> {
  /**
   * Makes the text box with this view tag take pictures from the keyboard; they arrive as
   * `onKeyboardImage`. Missing in builds made before it was added.
   */
  acceptKeyboardImages?(viewTag: number): Promise<void>;
  /** Resolves once the cut-out model is on the phone; downloads it the first time. */
  ensureModel(): Promise<void>;
  /** A 512x512 WebP with a white outline, in the cache folder. `wholePhoto` skips the cut-out. */
  make(uri: string, wholePhoto: boolean): Promise<MadeSticker>;
  /** Deletes a file `make` or `onKeyboardImage` returned. */
  discard(uri: string): void;
}

/** Null in a build made before the module was added: the app then hides "make a sticker". */
export const StickerMaker = requireOptionalNativeModule<StickerMakerModule>('StickerMaker');
