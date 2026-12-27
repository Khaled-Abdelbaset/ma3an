/**
 * The one door to an online sticker library (docs/STICKERS.md, "Online library"). A message
 * stores `prefix/name`, so a phone can draw a sticker without having the catalog. Another
 * library is another object of this type in `registry.ts`, with its own prefix.
 */
export type OnlineSticker = {
  id: string;
  /** What a screen reader says after "Sticker". */
  emoji: string;
  /** A key of the provider's `categories`, or a name of its own. */
  category: string;
  /** Everything a search may match, already normalised. */
  words: string;
};

export type StickerProvider = {
  prefix: string;
  /** Shown on the licences screen. */
  credit: string;
  /** Whether its terms allow keeping a file on the phone's disk. */
  keepsOnDisk: boolean;
  /** The whole catalog, most used first. Searching happens on the phone. */
  loadCatalog(): Promise<OnlineSticker[]>;
  /** The address of a name's picture, or null when the name cannot be one. */
  fileUrl(name: string, animated: boolean): Promise<string | null>;
  emoji(name: string): string;
};
