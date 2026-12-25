import type { Cursor, Message } from '../types';
import { attachments, localName, sortKey, storable } from './row';
import type { FileArea, RoomStore, Scope, SqlDb } from './types';

/**
 * `secure_delete` overwrites what is deleted, so the words of an unsent message do not linger in
 * the database file. The default journal (not WAL) keeps no second copy of old pages around.
 */
const SCHEMA = `
  PRAGMA secure_delete = ON;
  CREATE TABLE IF NOT EXISTS messages (
    user_id TEXT NOT NULL, space_id TEXT NOT NULL, id TEXT NOT NULL,
    at INTEGER NOT NULL, row TEXT NOT NULL,
    PRIMARY KEY (user_id, space_id, id)
  );
  CREATE INDEX IF NOT EXISTS messages_page ON messages (user_id, space_id, at DESC, id DESC);
  CREATE TABLE IF NOT EXISTS stored_values (
    user_id TEXT NOT NULL, space_id TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL,
    PRIMARY KEY (user_id, space_id, key)
  );
`;

type RowText = { row: string };

/**
 * The store over a database and a folder. Everything runs one after another: two writes cannot
 * interleave, and a read sees the writes asked for before it.
 */
export function createRoomStore(open: () => Promise<SqlDb | null>, files: FileArea): RoomStore {
  let opening: Promise<SqlDb | null> | null = null;
  let chain: Promise<unknown> = Promise.resolve();
  /** undefined: not told yet. null: nobody is signed in. */
  let owner: string | null | undefined;
  let generation = 0;
  const forgotten = new Set<string>();
  /** Files removed since the app started: a download still on its way must not put one back. */
  const dropped = new Set<string>();
  const downloading = new Map<string, Promise<string | null>>();

  const pathOf = (scope: Scope, name: string) =>
    `${scope.userId}/${scope.spaceId}/${localName(scope.spaceId, name)}`;

  function database(): Promise<SqlDb | null> {
    opening ??= (async () => {
      const db = await open();
      if (db) await db.exec(SCHEMA);
      return db;
    })().catch((error) => {
      // The name only: nothing of a message goes into a log.
      console.warn(`[room copy] not available: ${error instanceof Error ? error.name : 'error'}`);
      return null;
    });
    return opening;
  }

  /** Storage trouble never breaks the chat: the answer is then the empty one. */
  function inTurn<T>(work: (db: SqlDb) => Promise<T>, fallback: T): Promise<T> {
    const next = chain.then(async () => {
      const db = await database();
      return db ? work(db) : fallback;
    });
    const safe = next.catch((error) => {
      console.warn(`[room copy] ${error instanceof Error ? error.name : 'error'}`);
      return fallback;
    });
    chain = safe;
    return safe;
  }

  /** Whether an answer asked for at `epoch` may still be written. Checked when it is its turn. */
  const mayWrite = (scope: Scope, epoch: number) =>
    epoch === generation && owner === scope.userId && !forgotten.has(scope.spaceId);

  const at = (scope: Scope) => [scope.userId, scope.spaceId];

  async function stored(db: SqlDb, scope: Scope, id: string): Promise<Message | null> {
    const rows = await db.all<RowText>(
      'SELECT row FROM messages WHERE user_id = ? AND space_id = ? AND id = ?',
      [...at(scope), id],
    );
    return rows[0] ? (JSON.parse(rows[0].row) as Message) : null;
  }

  async function dropFile(scope: Scope, name: string) {
    dropped.add(pathOf(scope, name));
    await files.remove(pathOf(scope, name));
  }

  async function dropAttachments(db: SqlDb, scope: Scope, message: Message) {
    const gone = attachments(message);
    for (const name of gone.files) await dropFile(scope, name);
    for (const key of gone.keys) {
      await db.run('DELETE FROM stored_values WHERE user_id = ? AND space_id = ? AND key = ?', [
        ...at(scope),
        key,
      ]);
    }
  }

  function write(scope: Scope, messages: Message[], epoch: number, insert: boolean) {
    return inTurn(async (db) => {
      if (!mayWrite(scope, epoch)) return;
      for (const message of messages) {
        if (message.space_id !== scope.spaceId) continue;
        const next = storable(message);
        if (!next) continue;
        const before = await stored(db, scope, next.id);
        if (!before && !insert) continue;
        // An older answer arriving late must not bring unsent words back.
        if (before?.deleted_at && !next.deleted_at) continue;
        // Nor an older sealed version, nor one that cannot be opened over words that are here.
        if (before && !next.deleted_at) {
          const [had, has] = [before.rev ?? 1, next.rev ?? 1];
          if (has < had || (next.unreadable && !before.unreadable && has === had)) continue;
        }
        if (before && next.deleted_at) await dropAttachments(db, scope, before);
        await db.run(
          'INSERT OR REPLACE INTO messages (user_id, space_id, id, at, row) VALUES (?, ?, ?, ?, ?)',
          [...at(scope), next.id, sortKey(next.created_at), JSON.stringify(next)],
        );
      }
    }, undefined);
  }

  /** Removes every room that `keep` does not want, rows and files. */
  async function removeRooms(db: SqlDb, keep: (userId: string, spaceId: string) => boolean) {
    const rooms = await db.all<{ user_id: string; space_id: string }>(
      'SELECT user_id, space_id FROM messages UNION SELECT user_id, space_id FROM stored_values',
    );
    for (const { user_id, space_id } of rooms) {
      // The empty space holds what is about the account, not about one Room.
      if (space_id === '' || keep(user_id, space_id)) continue;
      for (const table of ['messages', 'stored_values']) {
        await db.run(`DELETE FROM ${table} WHERE user_id = ? AND space_id = ?`, [
          user_id,
          space_id,
        ]);
      }
      await files.remove(`${user_id}/${space_id}`);
    }
  }

  return {
    isAvailable: async () => (await database()) !== null,
    epoch: () => generation,

    setOwner(userId) {
      // Set at once: writes asked for right after this call are already for this person.
      owner = userId;
      return inTurn(async (db) => {
        const others = await db.all<{ user_id: string }>(
          'SELECT user_id FROM messages WHERE user_id <> ? UNION SELECT user_id FROM stored_values WHERE user_id <> ?',
          [userId, userId],
        );
        for (const { user_id } of others) {
          await db.run('DELETE FROM messages WHERE user_id = ?', [user_id]);
          await db.run('DELETE FROM stored_values WHERE user_id = ?', [user_id]);
          await files.remove(user_id);
        }
      }, undefined);
    },

    wipe() {
      owner = null;
      generation += 1;
      forgotten.clear();
      // The files go even when the database cannot be opened.
      const rows = inTurn(async (db) => {
        await db.run('DELETE FROM messages');
        await db.run('DELETE FROM stored_values');
      }, undefined);
      const done = rows.then(() => files.remove('')).catch(() => undefined);
      chain = done;
      return done;
    },

    keepOnlyRoom(userId, spaceId) {
      if (spaceId) forgotten.delete(spaceId);
      return inTurn(async (db) => {
        let removed = false;
        await removeRooms(db, (user, space) => {
          if (user !== userId || space === spaceId) return true;
          forgotten.add(space);
          removed = true;
          return false;
        });
        if (removed) generation += 1;
      }, undefined);
    },

    forgetRoom(scope) {
      forgotten.add(scope.spaceId);
      generation += 1;
      return inTurn(async (db) => {
        await removeRooms(db, (user, space) => user !== scope.userId || space !== scope.spaceId);
        await db.run('DELETE FROM stored_values WHERE user_id = ? AND space_id = ? AND key = ?', [
          scope.userId,
          '',
          'myRoom',
        ]);
      }, undefined);
    },

    saveMessages: (scope, messages, epoch) => write(scope, messages, epoch, true),
    updateMessages: (scope, messages, epoch) => write(scope, messages, epoch, false),

    removeMessages(scope, ids, epoch) {
      return inTurn(async (db) => {
        if (!mayWrite(scope, epoch)) return;
        for (const id of ids) {
          const before = await stored(db, scope, id);
          if (!before) continue;
          await dropAttachments(db, scope, before);
          await db.run('DELETE FROM messages WHERE user_id = ? AND space_id = ? AND id = ?', [
            ...at(scope),
            id,
          ]);
        }
      }, undefined);
    },

    setPins(scope, pinned, epoch) {
      return inTurn(async (db) => {
        if (!mayWrite(scope, epoch)) return;
        const wanted = new Map(pinned.map((m) => [m.id, m]));
        const rows = await db.all<RowText>(
          'SELECT row FROM messages WHERE user_id = ? AND space_id = ?',
          at(scope),
        );
        for (const { row } of rows) {
          const message = JSON.parse(row) as Message;
          const pin = wanted.get(message.id);
          const pinned_at = pin?.pinned_at ?? null;
          if (message.pinned_at === pinned_at) continue;
          await db.run(
            'UPDATE messages SET row = ? WHERE user_id = ? AND space_id = ? AND id = ?',
            [
              JSON.stringify({ ...message, pinned_at, pinned_by: pin?.pinned_by ?? null }),
              ...at(scope),
              message.id,
            ],
          );
        }
      }, undefined);
    },

    page(scope, before: Cursor | null, limit) {
      return inTurn(async (db) => {
        const older = before ? 'AND (at < ? OR (at = ? AND id < ?))' : '';
        const key = before ? sortKey(before.createdAt) : 0;
        const rows = await db.all<RowText>(
          `SELECT row FROM messages WHERE user_id = ? AND space_id = ? ${older}
           ORDER BY at DESC, id DESC LIMIT ?`,
          [...at(scope), ...(before ? [key, key, before.id] : []), limit],
        );
        return rows.map((r) => JSON.parse(r.row) as Message);
      }, [] as Message[]);
    },

    snapshot(scope) {
      const next = chain.then(async () => {
        const db = await database();
        if (!db) throw new Error('room copy not available');
        const rows = await db.all<RowText>(
          'SELECT row FROM messages WHERE user_id = ? AND space_id = ? ORDER BY at DESC, id DESC',
          at(scope),
        );
        const values = await db.all<{ key: string; value: string }>(
          'SELECT key, value FROM stored_values WHERE user_id = ? AND space_id = ?',
          at(scope),
        );
        return {
          messages: rows.map((r) => JSON.parse(r.row) as Message),
          values: values.map((r) => ({ key: r.key, value: JSON.parse(r.value) as unknown })),
        };
      });
      chain = next.catch(() => undefined);
      return next;
    },

    byIds(scope, ids) {
      return inTurn(async (db) => {
        const found: Message[] = [];
        for (const id of ids) {
          const message = await stored(db, scope, id);
          if (message) found.push(message);
        }
        return found;
      }, [] as Message[]);
    },

    getValue<T>(scope: Scope, key: string) {
      return inTurn<T | null>(async (db) => {
        const rows = await db.all<{ value: string }>(
          'SELECT value FROM stored_values WHERE user_id = ? AND space_id = ? AND key = ?',
          [...at(scope), key],
        );
        return rows[0] ? (JSON.parse(rows[0].value) as T) : null;
      }, null);
    },

    setValue(scope, key, value, epoch) {
      return inTurn(async (db) => {
        if (!mayWrite(scope, epoch)) return;
        await db.run(
          'INSERT OR REPLACE INTO stored_values (user_id, space_id, key, value) VALUES (?, ?, ?, ?)',
          [...at(scope), key, JSON.stringify(value)],
        );
      }, undefined);
    },

    removeValue(scope, key) {
      return inTurn(async (db) => {
        await db.run('DELETE FROM stored_values WHERE user_id = ? AND space_id = ? AND key = ?', [
          ...at(scope),
          key,
        ]);
      }, undefined);
    },

    values<T>(scope: Scope, prefix: string) {
      return inTurn(
        async (db) => {
          const rows = await db.all<{ key: string; value: string }>(
            `SELECT key, value FROM stored_values
             WHERE user_id = ? AND space_id = ? AND substr(key, 1, ?) = ?`,
            [...at(scope), prefix.length, prefix],
          );
          return rows.map((r) => ({ key: r.key, value: JSON.parse(r.value) as T }));
        },
        [] as { key: string; value: T }[],
      );
    },

    fileUri(scope, name) {
      return inTurn(() => files.uri(pathOf(scope, name)), null);
    },

    saveFile(scope, name, source, epoch) {
      const path = pathOf(scope, name);
      const wanted = () => mayWrite(scope, epoch) && !dropped.has(path);
      // Two askers share one download. It is outside the chain: it must not hold up reads.
      const current = downloading.get(path);
      if (current) return current;
      const work = (async () => {
        if (!(await database()) || !wanted()) return null;
        const uri = await files.save(path, source);
        if (wanted()) return uri;
        // Signed out, left or unsent while it was on its way.
        await files.remove(path);
        return null;
      })();
      const safe = work.catch(() => null).finally(() => downloading.delete(path));
      downloading.set(path, safe);
      return safe;
    },

    removeFile(scope, name) {
      return inTurn(() => dropFile(scope, name), undefined);
    },
  };
}
