import type { Cursor, Message } from '../types';

/**
 * The phone's own copy of a Room (PB2). This file is the whole surface of it: the chat, the
 * sync, and later encryption and backup use only what is here.
 *
 * Two seams for what comes later, without deciding it now:
 *  - `SqlDb` and `FileArea` are where the copy physically lives. Encryption of the copy at rest
 *    is another implementation of these two; nothing above them changes.
 *  - Server rows enter through `sync.ts`, which hands the store what the screen shows. Opening
 *    end-to-end encrypted rows and files belongs there, before they are saved.
 * Backup reads with `snapshot` and `fileUri`, and restores
 * with `saveMessages`, `setValue` and `saveFile`.
 */
export type Scope = { userId: string; spaceId: string };

/** A database the store can use. Parameters are positional (`?`). */
export type SqlDb = {
  exec: (sql: string) => Promise<void>;
  run: (sql: string, params?: (string | number | null)[]) => Promise<void>;
  all: <T>(sql: string, params?: (string | number | null)[]) => Promise<T[]>;
};

/** Where the files are. Every path is relative to one private folder. */
export type FileArea = {
  /** The file's uri, or null when it is not on this phone. */
  uri: (path: string) => Promise<string | null>;
  /** Downloads or copies a file into place and returns its uri. */
  save: (path: string, source: string) => Promise<string>;
  /** Removes a file or a folder with everything in it. Harmless when it is not there. */
  remove: (path: string) => Promise<void>;
  /** Bytes of everything in a folder; 0 when it is not there. */
  size: (path: string) => Promise<number>;
};

export interface RoomStore {
  /** False in a build without the database: the app then reads the server, as before. */
  isAvailable(): Promise<boolean>;

  /**
   * Who is signed in. What belongs to anyone else is removed, and from now on only this person's
   * data is written.
   */
  setOwner(userId: string): Promise<void>;
  /** Sign-out: everything goes, and nothing is written until `setOwner`. */
  wipe(): Promise<void>;
  /** The server says which Room is mine (or that I have none): every other one is removed. */
  keepOnlyRoom(userId: string, spaceId: string | null): Promise<void>;
  /** I left this Room. */
  forgetRoom(scope: Scope): Promise<void>;
  /**
   * Take this before asking the server and pass it to the write: if anything was wiped in
   * between, the answer is not written back.
   */
  epoch(): number;

  /** Adds or replaces messages. An unsent one loses its words and its files. */
  saveMessages(scope: Scope, messages: Message[], epoch: number): Promise<void>;
  /** The same, but only for messages that are already here. */
  updateMessages(scope: Scope, messages: Message[], epoch: number): Promise<void>;
  removeMessages(scope: Scope, ids: string[], epoch: number): Promise<void>;
  /** Makes the pins here the same as these. */
  setPins(scope: Scope, pinned: Message[], epoch: number): Promise<void>;
  /** My partner's messages the server has not yet been told are saved here, newest first. */
  unconfirmed(scope: Scope): Promise<Message[]>;
  markConfirmed(scope: Scope, saved: { id: string; rev: number }[], epoch: number): Promise<void>;
  /** Newest first, older than `before`. */
  page(scope: Scope, before: Cursor | null, limit: number): Promise<Message[]>;
  byIds(scope: Scope, ids: string[]): Promise<Message[]>;
  /** Text messages holding these folded words (`foldSearch`), newest first. */
  search(scope: Scope, words: string, before: Cursor | null, limit: number): Promise<Message[]>;
  /** Photo messages that were not unsent, newest first. */
  photos(scope: Scope, before: Cursor | null, limit: number): Promise<Message[]>;
  /** The pinned messages held here, newest pin first. */
  pinned(scope: Scope): Promise<Message[]>;
  /** The message with up to `older` before it and `newer` after it, newest first. */
  around(scope: Scope, target: Message, older: number, newer: number): Promise<Message[]>;
  /** Bytes of the files kept for this Room. */
  fileBytes(scope: Scope): Promise<number>;
  /**
   * Everything kept of one Room, for backup: messages newest first and the records. Unlike the
   * reads above it throws when the copy cannot be read, so that never looks like "empty".
   */
  snapshot(
    scope: Scope,
  ): Promise<{ messages: Message[]; values: { key: string; value: unknown }[] }>;

  /** Small records beside the messages: how far the sync got, details of media and sounds. */
  getValue<T>(scope: Scope, key: string): Promise<T | null>;
  setValue(scope: Scope, key: string, value: unknown, epoch: number): Promise<void>;
  removeValue(scope: Scope, key: string): Promise<void>;
  /** Every record whose key starts with `prefix`. */
  values<T>(scope: Scope, prefix: string): Promise<{ key: string; value: T }[]>;

  /** Files are named by where they are on the server: `<bucket>/<space>/...`. */
  fileUri(scope: Scope, name: string): Promise<string | null>;
  /** `source` is a link or a local uri. Null when it could not be kept. */
  saveFile(scope: Scope, name: string, source: string, epoch: number): Promise<string | null>;
  removeFile(scope: Scope, name: string): Promise<void>;
}
