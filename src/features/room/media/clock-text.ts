import { formatNumber } from '@/lib/format';

import { clockParts } from './logic';

/** A length such as 1:05, in the app's digits. */
export function clockText(ms: number): string {
  const { minutes, seconds } = clockParts(ms);
  return `${formatNumber(minutes)}:${formatNumber(Math.floor(seconds / 10))}${formatNumber(seconds % 10)}`;
}
