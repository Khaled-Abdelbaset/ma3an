import type { DriveFile } from './drive';

/** When the newest file was written and what all of them take in Drive; null with none. */
export function summarizeBackups(files: DriveFile[]): { lastAt: string; bytes: number } | null {
  if (files.length === 0) return null;
  return {
    lastAt: files.map((f) => f.modifiedTime).reduce((a, b) => (a > b ? a : b)),
    bytes: files.reduce((sum, f) => sum + f.size, 0),
  };
}

export type SizeUnit = 'kb' | 'mb' | 'gb';

/** A size in the unit a person would say it in, with at most one decimal. */
export function sizeParts(bytes: number): { value: number; unit: SizeUnit } {
  const units: SizeUnit[] = ['kb', 'mb', 'gb'];
  let value = bytes / 1024;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  // Anything at all shows as at least 1 KB rather than 0.
  if (index === 0) return { value: bytes > 0 ? Math.max(1, Math.round(value)) : 0, unit: 'kb' };
  return { value: Math.round(value * 10) / 10, unit: units[index] };
}
