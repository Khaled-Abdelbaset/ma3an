/**
 * The light scrim over a photo background (#27). The old one darkened the whole picture by 45%,
 * so people could not tell which photo they had set. Now a faint veil covers everything and a
 * shade fades out from the top, behind the name, faces and streak.
 */
export const PHOTO_SCRIM = {
  veil: 'rgba(0,0,0,0.06)',
  shadeTop: 'rgba(0,0,0,0.42)',
  shadeBottom: 'rgba(0,0,0,0)',
} as const;

/** The color a photo pixel of gray level `photo` (0..255) shows at the very top, under the scrim. */
export function scrimmedGray(photo: number): number {
  const veil = 0.06;
  const shade = 0.42;
  const afterVeil = photo * (1 - veil);
  return Math.round(afterVeil * (1 - shade));
}
