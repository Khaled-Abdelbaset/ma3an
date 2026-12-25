/**
 * PB2: where the copy lives on the phone: an SQLite database and a folder, both private to the
 * app (and left out of Android's backup, `allowBackup: false`). Both native modules are asked
 * for only when first used, so a build made before `expo-sqlite` was added still runs.
 */
import { requireOptionalNativeModule } from 'expo';

import type { FileArea, SqlDb } from './types';

const DATABASE = 'room-copy.db';
const FOLDER = 'room-copy';

export async function deviceDatabase(): Promise<SqlDb | null> {
  // Importing the package without its native half is a fatal error, so look first.
  if (!requireOptionalNativeModule('ExpoSQLite')) return null;
  const { openDatabaseAsync } = await import('expo-sqlite');
  const db = await openDatabaseAsync(DATABASE);
  return {
    exec: (sql) => db.execAsync(sql),
    run: async (sql, params = []) => {
      await db.runAsync(sql, params);
    },
    all: <T>(sql: string, params: (string | number | null)[] = []) =>
      db.getAllAsync<T>(sql, params),
  };
}

async function fileSystem() {
  return import('expo-file-system');
}

export const deviceFiles: FileArea = {
  async uri(path) {
    const { File, Paths } = await fileSystem();
    const file = new File(Paths.document, FOLDER, path);
    return file.exists ? file.uri : null;
  },

  async save(path, source) {
    const { File, Directory, Paths } = await fileSystem();
    const file = new File(Paths.document, FOLDER, path);
    new Directory(file.parentDirectory.uri).create({ intermediates: true, idempotent: true });
    // Into a side file first: a download cut short must not look like the whole file.
    const part = new File(`${file.uri}.part`);
    if (part.exists) part.delete();
    if (/^https?:/.test(source)) await File.downloadFileAsync(source, part);
    else await new File(source).copy(part);
    if (file.exists) file.delete();
    await part.move(file);
    return new File(Paths.document, FOLDER, path).uri;
  },

  async size(path) {
    const { Directory, Paths } = await fileSystem();
    const folder = new Directory(Paths.document, FOLDER, path);
    return folder.exists ? (folder.size ?? 0) : 0;
  },

  async remove(path) {
    const { Directory, File, Paths } = await fileSystem();
    const file = new File(Paths.document, FOLDER, path);
    if (path !== '' && file.exists) return file.delete();
    const folder = new Directory(Paths.document, FOLDER, path);
    if (folder.exists) folder.delete();
  },
};
