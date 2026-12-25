/** The engine on the real phone, and what the screen and the schedule ask of it. */
import Constants from 'expo-constants';

import { exportKeyring } from '@/features/crypto/keys';
import { cryptoSupported } from '@/features/crypto/primitives';
import { roomStore } from '@/features/room/local';
import { loadMyRoomKept } from '@/features/room/local/room';

import { openBackupDrive } from './api';
import { network, tempFiles } from './device';
import { createEngine, type Found } from './engine';
import { BackupError, errorCode, type BackupErrorCode } from './errors';
import { restoreKeyring } from './keyring';
import { getRun, runJob, setWaiting, type BackupRun } from './run';
import { isDue } from './schedule';
import { loadSettings, saveSettings } from './settings';
import { vault } from './vault';

const engine = createEngine({
  drive: openBackupDrive,
  store: roomStore,
  temp: tempFiles,
  vault,
  keys: { export: exportKeyring, restore: restoreKeyring },
  roomId: async (userId) => {
    const room = await loadMyRoomKept(userId);
    if (room.error !== null) throw new BackupError('network');
    return room.data?.id ?? null;
  },
  appVersion: Constants.expoConfig?.version ?? '',
});

export type BackupInfo = {
  /** A password is set on this phone. */
  hasKey: boolean;
  /** The backup in Drive, or null with none. */
  found: Found | null;
  /** Why Drive could not be asked. */
  error: BackupErrorCode | null;
};

export async function backupInfo(userId: string): Promise<BackupInfo> {
  if (!cryptoSupported()) return { hasKey: false, found: null, error: 'unavailable' };
  const hasKey = !!(await vault.load(userId).catch(() => null));
  try {
    return { hasKey, found: await engine.find(userId), error: null };
  } catch (e) {
    return { hasKey, found: null, error: errorCode(e) };
  }
}

export function startBackup(userId: string, options?: { replace?: boolean }): Promise<BackupRun> {
  return runJob(userId, 'backup', async (watch) => {
    const outcome = await engine.backup(userId, watch, options);
    await saveSettings(userId, { lastBackupAt: outcome.createdAt });
    return outcome;
  });
}

export function startRestore(userId: string, password: string): Promise<BackupRun> {
  return runJob(userId, 'restore', (watch) => engine.restore(userId, password, watch));
}

/** The first password also turns automatic backup on, daily (PRIVACY_DESIGN.md §9.1). */
export async function setBackupPassword(userId: string, password: string): Promise<void> {
  await engine.setPassword(userId, password);
  const { frequency } = await loadSettings(userId);
  if (frequency === 'off') await saveSettings(userId, { frequency: 'daily' });
}

export const changeBackupPassword = engine.changePassword;

export async function deleteBackup(userId: string): Promise<void> {
  await engine.erase(userId);
  await saveSettings(userId, { frequency: 'off', lastBackupAt: null });
}

/** The automatic backup: only when it is due, and only on a network the person allows. */
export async function runIfDue(userId: string): Promise<BackupRun> {
  const settings = await loadSettings(userId);
  const due = settings.email && isDue(settings.frequency, settings.lastBackupAt, Date.now());
  if (!due || !cryptoSupported() || !(await vault.load(userId))) return getRun(userId);
  const { online, wifi } = await network();
  if (!online || (settings.wifiOnly && !wifi)) {
    setWaiting(userId, online ? 'wifi' : 'internet');
    return getRun(userId);
  }
  return startBackup(userId);
}
