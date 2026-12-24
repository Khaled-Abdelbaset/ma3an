import { ToastAndroid } from 'react-native';

import { t } from '@/i18n';

/** Copies and says so for a moment. Returns why it failed, already translated, or null. */
export async function copyMessage(text: string): Promise<string | null> {
  try {
    // expo-clipboard is a native module: absent in a build made before it was added.
    const Clipboard = await import('expo-clipboard');
    await Clipboard.setStringAsync(text);
  } catch {
    return t('room.err.copyFailed');
  }
  // Read out by TalkBack too.
  ToastAndroid.show(t('room.copied'), ToastAndroid.SHORT);
  return null;
}
