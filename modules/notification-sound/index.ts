import { requireOptionalNativeModule, type NativeModule } from 'expo';

export type PickedSound =
  { kind: 'default' } | { kind: 'silent' } | { kind: 'sound'; uri: string; title: string };

export type SoundChannel = {
  id: string;
  name: string;
  importance: 'high' | 'default' | 'low';
  /** Milliseconds: pause, vibrate, pause, vibrate... */
  vibration: number[];
  /** Null means silent. */
  soundUri: string | null;
  /** An existing channel whose importance and vibration are kept. */
  copyFrom: string | null;
};

export declare class NotificationSoundModule extends NativeModule {
  /**
   * Opens the phone's notification sound picker. `current` is null for the default sound, "" for
   * silent, else a sound's uri. Resolves null when the person backs out.
   */
  pick(title: string, current: string | null): Promise<PickedSound | null>;
  createChannel(channel: SoundChannel): Promise<void>;
}

/** Null in a build made before the module was added: the app then hides the sound choice. */
export const NotificationSound =
  requireOptionalNativeModule<NotificationSoundModule>('NotificationSound');
