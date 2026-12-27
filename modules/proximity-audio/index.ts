import { requireOptionalNativeModule, type NativeModule } from 'expo';

export declare class ProximityAudioModule extends NativeModule {
  /**
   * A voice started to sound on this `expo-audio` player: from now, holding the phone to the ear
   * moves it to the earpiece and darkens the screen. Headphones and Bluetooth are left alone.
   */
  start(player: object): Promise<void>;
  /** It stopped: the sensor, the screen lock and the earpiece are let go. */
  stop(): Promise<void>;
}

/** Null in a build made before the module was added: voices then stay on the loudspeaker. */
export const ProximityAudio = requireOptionalNativeModule<ProximityAudioModule>('ProximityAudio');
