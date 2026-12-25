import { deviceDatabase, deviceFiles } from './device';
import { createRoomStore } from './store';
import type { RoomStore } from './types';

export type { RoomStore, Scope } from './types';

/** The one copy on this phone. */
export const roomStore: RoomStore = createRoomStore(deviceDatabase, deviceFiles);
