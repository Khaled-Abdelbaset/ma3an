/** Arabic-Indic digits for every number shown in the UI, e.g. 33 -> ٣٣. */
export function formatNumber(value: number): string {
  return value.toLocaleString('ar-EG');
}
