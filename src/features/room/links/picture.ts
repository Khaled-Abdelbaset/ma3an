/**
 * MA3-322 (V4-8): a page's picture, made small on the sender's phone to travel inside the
 * message. The native modules are asked for only here, when there is a picture.
 */

/** Wide enough for the card, small enough for a row. Tried in order until one fits. */
const STEPS = [
  { width: 480, compress: 0.6 },
  { width: 360, compress: 0.5 },
  { width: 240, compress: 0.45 },
];

export async function shrinkPicture(
  bytes: Uint8Array,
  max: number,
): Promise<{ image: string; width: number; height: number } | null> {
  try {
    const { File, Paths } = await import('expo-file-system');
    const { ImageManipulator, SaveFormat } = await import('expo-image-manipulator');
    const source = new File(Paths.cache, `link-preview-${Date.now()}`);
    source.create({ overwrite: true });
    try {
      await source.write(bytes);
      const original = await ImageManipulator.manipulate(source.uri).renderAsync();
      for (const { width, compress } of STEPS) {
        const context = ImageManipulator.manipulate(source.uri);
        if (original.width > width) context.resize({ width });
        const saved = await (
          await context.renderAsync()
        ).saveAsync({ compress, format: SaveFormat.JPEG, base64: true });
        new File(saved.uri).delete();
        if (saved.base64 && saved.base64.length <= max) {
          return { image: saved.base64, width: saved.width, height: saved.height };
        }
      }
      return null;
    } finally {
      source.delete();
    }
  } catch {
    return null;
  }
}
