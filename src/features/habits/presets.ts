/** Ready-made tasbeeh counters (F9). Picking one fills the title and target, which stay editable. */
export type HabitPreset = { id: string; title: string; target: number };

export const HABIT_PRESETS: readonly HabitPreset[] = [
  { id: 'subhan-allah', title: 'سبحان الله', target: 33 },
  { id: 'alhamdulillah', title: 'الحمد لله', target: 33 },
  { id: 'allahu-akbar', title: 'الله أكبر', target: 33 },
  { id: 'la-ilaha-illa-allah', title: 'لا إله إلا الله', target: 100 },
  { id: 'istighfar', title: 'الاستغفار', target: 1000 },
  { id: 'salat-nabi', title: 'الصلاة على النبي', target: 1000 },
];
