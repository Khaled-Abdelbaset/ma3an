/** Test helpers: the real SQL on Node's own SQLite, and files as a set of paths. */
import { createRoomStore } from './store';
import type { FileArea, SqlDb } from './types';

type NodeSqlite = {
  DatabaseSync: new (path: string) => {
    exec: (sql: string) => void;
    prepare: (sql: string) => {
      run: (...params: unknown[]) => unknown;
      all: (...params: unknown[]) => unknown[];
    };
  };
};

export function memoryDb(): SqlDb {
  const getBuiltin = (process as unknown as { getBuiltinModule: (name: string) => NodeSqlite })
    .getBuiltinModule;
  const db = new (getBuiltin('node:sqlite').DatabaseSync)(':memory:');
  return {
    exec: async (sql) => db.exec(sql),
    run: async (sql, params = []) => void db.prepare(sql).run(...params),
    all: async <T>(sql: string, params: (string | number | null)[] = []) =>
      db.prepare(sql).all(...params) as T[],
  };
}

export function memoryFiles() {
  const held = new Map<string, string>();
  const area: FileArea = {
    uri: async (path) => (held.has(path) ? `file:///copy/${path}` : null),
    save: async (path, source) => {
      held.set(path, source);
      return `file:///copy/${path}`;
    },
    // Every file counts as a thousand bytes.
    size: async (path) => [...held.keys()].filter((k) => k.startsWith(`${path}/`)).length * 1000,
    remove: async (path) => {
      for (const key of held.keys()) {
        if (path === '' || key === path || key.startsWith(`${path}/`)) held.delete(key);
      }
    },
  };
  return { area, held };
}

export function memoryStore() {
  const db = memoryDb();
  const files = memoryFiles();
  return { db, files: files.held, store: createRoomStore(async () => db, files.area) };
}
