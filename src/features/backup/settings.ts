import AsyncStorage from '@react-native-async-storage/async-storage';

/** Kept on the phone only, one entry per app account. It stays through sign-out. */
const PREFIX = 'ma3an.backup.';

export const FREQUENCIES = ['off', 'daily', 'weekly', 'monthly'] as const;
export type BackupFrequency = (typeof FREQUENCIES)[number];

export type BackupSettings = {
  /** The Google account that holds the backup, or null when Drive is not connected. */
  email: string | null;
  wifiOnly: boolean;
  frequency: BackupFrequency;
  /** When this phone last finished a backup. */
  lastBackupAt: string | null;
};

export const DEFAULT_SETTINGS: BackupSettings = {
  email: null,
  wifiOnly: true,
  frequency: 'off',
  lastBackupAt: null,
};

export function parseSettings(text: string | null): BackupSettings {
  try {
    const raw = JSON.parse(text ?? '{}') as Partial<BackupSettings> | null;
    return {
      email: typeof raw?.email === 'string' && raw.email ? raw.email : null,
      wifiOnly: typeof raw?.wifiOnly === 'boolean' ? raw.wifiOnly : DEFAULT_SETTINGS.wifiOnly,
      frequency: FREQUENCIES.find((f) => f === raw?.frequency) ?? DEFAULT_SETTINGS.frequency,
      lastBackupAt: typeof raw?.lastBackupAt === 'string' ? raw.lastBackupAt : null,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function loadSettings(userId: string): Promise<BackupSettings> {
  return parseSettings(await AsyncStorage.getItem(PREFIX + userId));
}

export async function saveSettings(
  userId: string,
  change: Partial<BackupSettings>,
): Promise<BackupSettings> {
  const next = { ...(await loadSettings(userId)), ...change };
  await AsyncStorage.setItem(PREFIX + userId, JSON.stringify(next));
  return next;
}
