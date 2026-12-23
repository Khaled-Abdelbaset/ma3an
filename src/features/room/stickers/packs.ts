/**
 * Pure rules of the server sticker packs (docs/STICKERS.md, "Add a server pack"). A message
 * stores `pack/name`; the file is `pack/name.<webp|png>` in the sticker-packs bucket.
 */
export const PACK_BUCKET = 'sticker-packs';

export type PackRow = {
  id: string;
  title_ar: string;
  title_en: string;
  credit: string;
  position: number;
  hidden: boolean;
  pack_stickers: {
    name: string;
    format: string;
    label_ar: string;
    label_en: string;
    position: number;
  }[];
};

export type PackSticker = { id: string; path: string; labelAr: string; labelEn: string };

export type Pack = {
  id: string;
  titleAr: string;
  titleEn: string;
  credit: string;
  /** Retired: old messages still draw it, the tray does not offer it. */
  hidden: boolean;
  stickers: PackSticker[];
};

type Ordered = { position: number };
const byPosition = <T extends Ordered>(a: T & { key: string }, b: T & { key: string }) =>
  a.position - b.position || a.key.localeCompare(b.key);

/** The catalog in the order to show it. A pack without stickers is left out. */
export function toPacks(rows: readonly PackRow[]): Pack[] {
  return rows
    .map((row) => ({ ...row, key: row.id }))
    .sort(byPosition)
    .filter((row) => row.pack_stickers.length > 0)
    .map((row) => ({
      id: row.id,
      titleAr: row.title_ar,
      titleEn: row.title_en,
      credit: row.credit,
      hidden: row.hidden,
      stickers: row.pack_stickers
        .map((s) => ({ ...s, key: s.name }))
        .sort(byPosition)
        .map((s) => ({
          id: `${row.id}/${s.name}`,
          path: `${row.id}/${s.name}.${s.format}`,
          labelAr: s.label_ar,
          labelEn: s.label_en,
        })),
    }));
}

/** Every sticker the catalog knows, hidden packs included, by its message id. */
export function stickersById(packs: readonly Pack[]): Map<string, PackSticker> {
  return new Map(packs.flatMap((pack) => pack.stickers.map((s) => [s.id, s] as const)));
}
