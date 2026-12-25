/** The phone's side of a backup: short-lived files and the network. Modules are loaded on use. */
import { requireOptionalNativeModule } from 'expo';

import type { TempFiles } from './engine';

function fileSystem(): typeof import('expo-file-system') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo-file-system');
}

function cached(name: string) {
  const { File, Paths } = fileSystem();
  return new File(Paths.cache, `backup-${name}`);
}

export const tempFiles: TempFiles = {
  async write(name, bytes) {
    const file = cached(name);
    if (file.exists) file.delete();
    file.create();
    await file.write(bytes);
    return file.uri;
  },
  read: (uri) => new (fileSystem().File)(uri).bytes(),
  uri: (name) => cached(name).uri,
  remove(uri) {
    const file = new (fileSystem().File)(uri);
    if (file.exists) file.delete();
  },
};

/** A build without the network module counts as mobile data: it asks, and never spends it. */
export async function network(): Promise<{ online: boolean; wifi: boolean }> {
  if (!requireOptionalNativeModule('ExpoNetwork')) return { online: true, wifi: false };
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Network = require('expo-network') as typeof import('expo-network');
  const state = await Network.getNetworkStateAsync();
  return {
    online: state.isConnected !== false,
    wifi:
      state.type === Network.NetworkStateType.WIFI ||
      state.type === Network.NetworkStateType.ETHERNET,
  };
}
