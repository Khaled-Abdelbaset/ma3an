/* eslint-disable @typescript-eslint/no-require-imports -- optional native modules, see below */
import { PHOTO_MAX_WIDTH, PHOTO_QUALITY, targetPhotoWidth } from './appearance';

/**
 * F17: pick a photo from the gallery and shrink it before upload.
 *
 * `expo-image-picker` and `expo-image-manipulator` are native modules, so they exist only in a
 * development build made AFTER they are added to package.json. They are loaded lazily and
 * optionally: until then `isPhotoPickerAvailable()` is false and the UI hides the photo option,
 * and the app keeps working with colors only.
 */
type Picker = {
  launchImageLibraryAsync: (o: object) => Promise<{
    canceled: boolean;
    assets?: { uri: string; width: number }[];
  }>;
};
type Manipulator = {
  manipulateAsync: (uri: string, actions: object[], options: object) => Promise<{ uri: string }>;
};

function load<T>(name: 'expo-image-picker' | 'expo-image-manipulator'): T | null {
  try {
    // Metro treats a require inside try/catch as optional, so a missing package is not a build error.
    return (
      name === 'expo-image-picker'
        ? require('expo-image-picker')
        : require('expo-image-manipulator')
    ) as T;
  } catch {
    return null;
  }
}

export function isPhotoPickerAvailable(): boolean {
  return (
    load<Picker>('expo-image-picker') !== null &&
    load<Manipulator>('expo-image-manipulator') !== null
  );
}

/** Opens the gallery; resolves to the resized JPEG bytes, or null if cancelled or unavailable. */
export async function pickBackgroundPhoto(): Promise<ArrayBuffer | null> {
  const picker = load<Picker>('expo-image-picker');
  const manipulator = load<Manipulator>('expo-image-manipulator');
  if (!picker || !manipulator) return null;

  const picked = await picker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 1,
  });
  const asset = picked.assets?.[0];
  if (picked.canceled || !asset) return null;

  const resized = await manipulator.manipulateAsync(
    asset.uri,
    [{ resize: { width: Math.min(targetPhotoWidth(asset.width), PHOTO_MAX_WIDTH) } }],
    { compress: PHOTO_QUALITY, format: 'jpeg' },
  );
  const response = await fetch(resized.uri);
  return response.arrayBuffer();
}

const AVATAR_SIZE = 512;

/** Same as the background picker, but with a square crop and a small result for a profile photo. */
export async function pickAvatarPhoto(): Promise<ArrayBuffer | null> {
  const picker = load<Picker>('expo-image-picker');
  const manipulator = load<Manipulator>('expo-image-manipulator');
  if (!picker || !manipulator) return null;

  const picked = await picker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  const asset = picked.assets?.[0];
  if (picked.canceled || !asset) return null;

  const resized = await manipulator.manipulateAsync(
    asset.uri,
    [{ resize: { width: Math.min(asset.width, AVATAR_SIZE) } }],
    { compress: PHOTO_QUALITY, format: 'jpeg' },
  );
  const response = await fetch(resized.uri);
  return response.arrayBuffer();
}
