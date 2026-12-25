/**
 * Google Drive for the app-wide backup (PB7). The only file that talks to Google's sign-in
 * library or the phone's files; screens and the backup job use what is exported here.
 *
 * The files are opaque: this folder neither builds nor reads a backup, and it never encrypts.
 * Whatever is passed to `uploadBackup` is stored as it is.
 */
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { fetch } from 'expo/fetch';
import { File, FileMode } from 'expo-file-system';

import { t } from '@/i18n';

import { createDrive, DriveError, type DriveFile } from './drive';
import { clearAllSettings, loadSettings, saveSettings } from './settings';

export type { DriveFile } from './drive';

/** Lets the app use only its own hidden folder, never the person's other files. */
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';

export type Result<T> = { data: T; error: null } | { data: null; error: string };

export type Connection =
  | { state: 'none' }
  /** `reconnect`: an account was chosen but Google no longer lets the app in without asking. */
  | { state: 'connected' | 'reconnect'; email: string };

/** The library has one configuration for the whole app, so it is set again before each use. */
function configure() {
  GoogleSignin.configure({ scopes: [DRIVE_SCOPE] });
}

const isUsable = (account: { user: { email: string }; scopes: string[] } | null, email: string) =>
  account?.user.email === email && account.scopes.includes(DRIVE_SCOPE);

/** Is the chosen account usable right now? Signs in quietly, never shows anything. */
async function hasAccess(email: string): Promise<boolean> {
  configure();
  if (isUsable(GoogleSignin.getCurrentUser(), email)) return true;
  const silent = await GoogleSignin.signInSilently().catch(() => null);
  return silent?.type === 'success' && isUsable(silent.data, email);
}

function message(error: unknown): string {
  if (error instanceof DriveError) {
    if (error.code === 'auth') return t('backup.err.auth');
    if (error.code === 'full') return t('backup.err.full');
    if (error.code === 'network') return t('error.network');
  }
  const code = String((error as { code?: unknown } | null)?.code ?? '');
  if (code === 'PLAY_SERVICES_NOT_AVAILABLE') return t('auth.err.playServices');
  // Android's NETWORK_ERROR status.
  if (code === '7') return t('error.network');
  return t('backup.err.generic');
}

async function attempt<T>(work: () => Promise<T>): Promise<Result<T>> {
  try {
    return { data: await work(), error: null };
  } catch (e) {
    return { data: null, error: message(e) };
  }
}

export function loadConnection(userId: string): Promise<Result<Connection>> {
  return attempt<Connection>(async () => {
    const { email } = await loadSettings(userId);
    if (!email) return { state: 'none' };
    return { state: (await hasAccess(email)) ? 'connected' : 'reconnect', email };
  });
}

/** Shows Google's account picker and permission screen. `data` is null when the person backs out. */
export async function connectDrive(userId: string): Promise<Result<string | null>> {
  try {
    configure();
    await GoogleSignin.hasPlayServices();
    // Forget the remembered account so the picker is always shown.
    await GoogleSignin.signOut().catch(() => null);
    const response = await GoogleSignin.signIn();
    if (response.type !== 'success') return { data: null, error: null };
    // Google lets a person leave a permission unticked and still continue.
    if (!response.data.scopes.includes(DRIVE_SCOPE)) {
      await GoogleSignin.signOut().catch(() => null);
      return { data: null, error: t('backup.err.permission') };
    }
    const { email } = response.data.user;
    await saveSettings(userId, { email });
    return { data: email, error: null };
  } catch (e) {
    return { data: null, error: message(e) };
  }
}

/**
 * Forgets the account and withdraws the app's permission. The files stay in the person's Drive.
 * `revoked` is false when Google could not be told (no internet, for example).
 */
export function disconnectDrive(userId: string): Promise<Result<{ revoked: boolean }>> {
  return attempt(async () => {
    const { email } = await loadSettings(userId);
    let revoked = false;
    if (email && (await hasAccess(email))) {
      revoked = await GoogleSignin.revokeAccess().then(
        () => true,
        () => false,
      );
    }
    await GoogleSignin.signOut().catch(() => null);
    await saveSettings(userId, { email: null });
    return { revoked };
  });
}

/** App sign-out: the next person on this phone must not reach the Drive of the last one. */
export async function forgetBackup(): Promise<void> {
  configure();
  await GoogleSignin.signOut().catch(() => null);
  await clearAllSettings();
}

/** A Drive client that only ever acts for the account this app user chose. */
async function driveFor(userId: string) {
  const { email } = await loadSettings(userId);
  if (!email || !(await hasAccess(email))) throw new DriveError('auth');
  return createDrive({
    // expo/fetch sends bytes as they are; its types only list the web's body kinds.
    fetch: (url, init) => fetch(url, { ...init, body: init.body as BodyInit | undefined }),
    getToken: async (stale) => {
      if (stale) await GoogleSignin.clearCachedAccessToken(stale);
      // The library hands out tokens for whoever is signed in now; check it is still them.
      if (GoogleSignin.getCurrentUser()?.user.email !== email) throw new DriveError('auth');
      return (await GoogleSignin.getTokens()).accessToken;
    },
  });
}

/** The files in the app's Drive folder, newest first. */
export function listBackups(userId: string): Promise<Result<DriveFile[]>> {
  return attempt(async () => (await driveFor(userId)).list());
}

/** Uploads the file at `sourceUri` as a new Drive file. Older ones are left for the caller. */
export function uploadBackup(
  userId: string,
  sourceUri: string,
  name: string,
  onProgress?: (sent: number, total: number) => void,
): Promise<Result<DriveFile>> {
  return attempt(async () => {
    const drive = await driveFor(userId);
    const handle = new File(sourceUri).open(FileMode.ReadOnly);
    try {
      const source = {
        size: handle.size ?? 0,
        read: (offset: number, length: number) => {
          handle.offset = offset;
          return handle.readBytes(length);
        },
      };
      return await drive.upload(name, source, onProgress);
    } finally {
      handle.close();
    }
  });
}

/** Downloads a Drive file to `targetUri`, replacing what is there. */
export function downloadBackup(
  userId: string,
  fileId: string,
  targetUri: string,
): Promise<Result<string>> {
  return attempt(async () => {
    const drive = await driveFor(userId);
    const { url, headers } = await drive.downloadRequest(fileId);
    const file = await File.downloadFileAsync(url, new File(targetUri), {
      headers,
      idempotent: true,
    });
    return file.uri;
  });
}

export function deleteBackup(userId: string, fileId: string): Promise<Result<true>> {
  return attempt<true>(async () => {
    await (await driveFor(userId)).remove(fileId);
    return true;
  });
}
