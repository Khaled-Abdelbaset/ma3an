/**
 * Picking what goes into the year and making it small enough, on the phone. Free storage is tight:
 * photos are shrunk, a video is compressed, a song has a low cap. Throws `year.errBig`,
 * `year.errLong`, `year.errCamera` or `year.errNeedUpdate` as a message key in `Error.message`.
 */
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { resizeFor } from '@/features/room/media/logic';

import { FILE_BYTES, PHOTO_SIDE, SONG_BYTES, VIDEO_MAX_MS, refusal, videoBitrate } from './logic';
import type { PickedFile } from './types';

const sizeOf = (uri: string) => new File(uri).size ?? 0;

async function camera(): Promise<void> {
  const { granted } = await ImagePicker.requestCameraPermissionsAsync();
  if (!granted) throw new Error('year.errCamera');
}

/** A photo (a month's or a top one) or a chat screenshot, at the largest step that fits its limit. */
export async function pickImage(
  kind: 'photo' | 'top' | 'chat' | 'last',
  fromCamera = false,
): Promise<PickedFile | null> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
  // The last photo of the year is a selfie of the two of them.
  if (kind === 'last') options.cameraType = ImagePicker.CameraType.front;
  if (fromCamera) await camera();
  const picked = await (fromCamera
    ? ImagePicker.launchCameraAsync(options)
    : ImagePicker.launchImageLibraryAsync(options));
  const asset = picked.canceled ? undefined : picked.assets[0];
  if (!asset) return null;
  const max = FILE_BYTES[kind] as number;
  // A screenshot keeps its height, so its words stay readable.
  const side = kind === 'chat' ? PHOTO_SIDE * 1.5 : PHOTO_SIDE;
  for (const step of [
    { side, quality: 0.75 },
    { side, quality: 0.55 },
    { side: side * 0.75, quality: 0.55 },
    { side: side * 0.55, quality: 0.45 },
  ]) {
    const context = ImageManipulator.manipulate(asset.uri);
    const resize = resizeFor(asset.width, asset.height, step.side);
    if (resize) context.resize(resize);
    const image = await context.renderAsync();
    const saved = await image.saveAsync({ compress: step.quality, format: SaveFormat.JPEG });
    if (sizeOf(saved.uri) <= max) {
      return { uri: saved.uri, ext: 'jpg', width: saved.width, height: saved.height };
    }
  }
  throw new Error('year.errBig');
}

type Compressor = typeof import('react-native-compressor');

/** Native, so a build made before it was added does not have it. */
function compressor(): Compressor {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- optional native module
    return require('react-native-compressor') as Compressor;
  } catch {
    throw new Error('year.errNeedUpdate');
  }
}

/** A clip of up to 30 seconds, compressed to under 8 MB. */
export async function pickVideo(fromCamera = false): Promise<PickedFile | null> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['videos'],
    videoMaxDuration: VIDEO_MAX_MS / 1000,
  };
  const { Video } = compressor();
  if (fromCamera) await camera();
  const picked = await (fromCamera
    ? ImagePicker.launchCameraAsync(options)
    : ImagePicker.launchImageLibraryAsync(options));
  const asset = picked.canceled ? undefined : picked.assets[0];
  if (!asset) return null;
  const ms = asset.duration ?? 0;
  if (refusal('video', { bytes: 0, ms }) === 'long') throw new Error('year.errLong');
  const uri = await Video.compress(asset.uri, {
    compressionMethod: 'manual',
    maxSize: 720,
    bitrate: videoBitrate(ms || VIDEO_MAX_MS),
    minimumFileSizeForCompress: 0,
  });
  if (refusal('video', { bytes: sizeOf(uri) })) throw new Error('year.errBig');
  return { uri, ext: 'mp4', ms, width: asset.width, height: asset.height };
}

/** A song: an audio file of the phone's own, as it is, up to 4 MB. */
export async function pickSong(): Promise<PickedFile | null> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: 'audio/*',
    copyToCacheDirectory: true,
  });
  const asset = picked.canceled ? undefined : picked.assets[0];
  if (!asset) return null;
  if (sizeOf(asset.uri) > SONG_BYTES) throw new Error('year.errBig');
  const dot = asset.name.lastIndexOf('.');
  const ext = dot > 0 ? asset.name.slice(dot + 1).toLowerCase() : '';
  return {
    uri: asset.uri,
    ext: /^[a-z0-9]{2,4}$/.test(ext) ? ext : 'mp3',
    name: (dot > 0 ? asset.name.slice(0, dot) : asset.name).slice(0, 80),
  };
}
