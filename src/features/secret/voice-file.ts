import { File } from 'expo-file-system';

/** Removes a recording from the phone. Safe when it is already gone. */
export function discardRecording(uri: string): void {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // It stays in the app's private cache, which Android may clear.
  }
}

/** The recording as base64, held in memory from here on: the file is deleted either way. */
export async function takeRecording(uri: string): Promise<string> {
  try {
    return await new File(uri).base64();
  } finally {
    discardRecording(uri);
  }
}
