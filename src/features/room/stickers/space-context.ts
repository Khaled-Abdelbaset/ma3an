import { createContext } from 'react';

/** The room a sticker is drawn in: a photo sticker's file lives in that space's folder. */
export const StickerSpace = createContext<string | null>(null);
