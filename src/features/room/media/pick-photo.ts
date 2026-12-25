import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import {
  PHOTO_MAX_BYTES,
  PHOTO_STEPS,
  THUMB_MAX_BYTES,
  THUMB_SIDE,
  resizeFor,
  type LocalPhoto,
} from './logic';

type Source = { uri: string; width: number; height: number };

async function shrink(source: Source, side: number, quality: number) {
  const context = ImageManipulator.manipulate(source.uri);
  const resize = resizeFor(source.width, source.height, side);
  if (resize) context.resize(resize);
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ compress: quality, format: SaveFormat.JPEG });
  const bytes = (await (await fetch(saved.uri)).arrayBuffer()).byteLength;
  return { ...saved, bytes };
}

/** The photo at the best size that fits the limit, or null when even the smallest does not. */
async function fit(
  source: Source,
  steps: readonly { side: number; quality: number }[],
  max: number,
) {
  for (const step of steps) {
    const result = await shrink(source, step.side, step.quality);
    if (result.bytes <= max) return result;
  }
  return null;
}

const OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };

/** A picked picture made small enough to send, without a thumbnail. Throws `too_large`. */
export async function shrinkPhoto(source: Source): Promise<Source> {
  const photo = await fit(source, PHOTO_STEPS, PHOTO_MAX_BYTES);
  if (!photo) throw new Error('too_large');
  return { uri: photo.uri, width: photo.width, height: photo.height };
}

/**
 * A photo from the phone's pictures. It is shrunk on the phone to about 200-400 KB plus a small
 * thumbnail, and the original never leaves the phone. Null when the person cancels; throws when
 * it cannot be read or made small enough.
 */
export async function pickPhoto(): Promise<LocalPhoto | null> {
  return prepare(await ImagePicker.launchImageLibraryAsync(OPTIONS));
}

/** The same from the camera. Throws `camera_denied` when the person says no to it. */
export async function takePhoto(): Promise<LocalPhoto | null> {
  const { granted } = await ImagePicker.requestCameraPermissionsAsync();
  if (!granted) throw new Error('camera_denied');
  return prepare(await ImagePicker.launchCameraAsync(OPTIONS));
}

async function prepare(picked: ImagePicker.ImagePickerResult): Promise<LocalPhoto | null> {
  const asset = picked.canceled ? undefined : picked.assets[0];
  if (!asset) return null;

  const photo = await fit(asset, PHOTO_STEPS, PHOTO_MAX_BYTES);
  const thumb = await fit(
    asset,
    [
      { side: THUMB_SIDE, quality: 0.6 },
      { side: THUMB_SIDE, quality: 0.3 },
    ],
    THUMB_MAX_BYTES,
  );
  if (!photo || !thumb) throw new Error('too_large');
  return { uri: photo.uri, thumbUri: thumb.uri, width: photo.width, height: photo.height };
}
