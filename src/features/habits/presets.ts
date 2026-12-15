import { t, type MessageKey } from '@/i18n';

/** Ready-made tasbeeh counters (F9). Picking one fills the title and target, which stay editable. */
export type HabitPreset = { id: string; target: number };

/** The preset's name in the app language (Arabic dhikr, or its transliteration in English). */
export function presetTitle(id: string): string {
  return t(`preset.${id}` as MessageKey);
}

export const HABIT_PRESETS: readonly HabitPreset[] = [
  { id: 'subhan-allah', target: 33 },
  { id: 'alhamdulillah', target: 33 },
  { id: 'allahu-akbar', target: 33 },
  { id: 'la-ilaha-illa-allah', target: 100 },
  { id: 'istighfar', target: 1000 },
  { id: 'salat-nabi', target: 1000 },
];
