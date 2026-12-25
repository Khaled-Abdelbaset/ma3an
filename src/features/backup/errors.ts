import { DriveError, type DriveErrorCode } from './drive';

export type BackupErrorCode =
  | DriveErrorCode
  /** The password does not open this backup. */
  | 'password'
  /** No backup password is set on this phone. */
  | 'noKey'
  /** The backup in Drive was made with another key: another phone, or set up again. */
  | 'otherKey'
  /** This phone holds far fewer messages than the backup: it must not replace it by itself. */
  | 'shrunk'
  /** A backup is there already, so a new password cannot be set over it. */
  | 'exists'
  | 'noBackup'
  | 'newer'
  | 'damaged'
  /** This build cannot keep the chat on the phone, or has no encryption. */
  | 'unavailable'
  | 'cancelled'
  | 'other';

export class BackupError extends Error {
  constructor(readonly code: BackupErrorCode) {
    super(`backup:${code}`);
  }
}

export function errorCode(error: unknown): BackupErrorCode {
  if (error instanceof BackupError || error instanceof DriveError) return error.code;
  return 'other';
}
