/**
 * MA3-11 (SM2): blocks screenshots and screen recording (Android FLAG_SECURE) while a secret is
 * open. The flag covers the app's own window only, not a React Native `Modal`, so the reader is
 * drawn inside the screen. It does nothing against a second camera, and the screen says so.
 */
export type CaptureModule = {
  preventScreenCaptureAsync: (key?: string) => Promise<void>;
  allowScreenCaptureAsync: (key?: string) => Promise<void>;
};

const KEY = 'secret';

/** `expo-screen-capture` is a native module: absent in a build made before it was added. */
const loadCapture = (): Promise<CaptureModule> => import('expo-screen-capture');

/** True when capture is blocked. False means the screen must not claim it is. */
export async function blockCapture(load = loadCapture): Promise<boolean> {
  try {
    await (await load()).preventScreenCaptureAsync(KEY);
    return true;
  } catch {
    return false;
  }
}

export async function allowCapture(load = loadCapture): Promise<void> {
  try {
    await (await load()).allowScreenCaptureAsync(KEY);
  } catch {
    // Nothing was blocked.
  }
}
