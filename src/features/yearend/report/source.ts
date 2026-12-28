/**
 * MA3-322: where the report's screens get their data. Sample data for now: the data layer
 * (`features/yearend`) replaces these two with decrypted rows of the space.
 */
import { sampleReport, sampleShelf } from './sample';
import type { ShelfYear, YearReport } from './types';

export function useYearReport(_spaceId: string, year: number): YearReport {
  return sampleReport(year);
}

export function useShelf(_spaceId: string): ShelfYear[] {
  return sampleShelf;
}
