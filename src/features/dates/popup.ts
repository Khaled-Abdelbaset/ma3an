import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * V6-11: the day's pop-up shows once per date per phone. Only the day and the ids of the dates
 * already celebrated on it are kept, never a title.
 */
export function popupSeen(
  stored: string | null,
  day: string,
  ids: readonly string[],
): { due: boolean; next: string } {
  const [keptDay, list = ''] = (stored ?? '').split('|');
  const seen = keptDay === day ? list.split(',').filter(Boolean) : [];
  return {
    due: ids.some((id) => !seen.includes(id)),
    next: `${day}|${[...new Set([...seen, ...ids])].join(',')}`,
  };
}

const key = (userId: string, spaceId: string) => `ma3an.datePopup.${userId}.${spaceId}`;

/** What to remember if today's pop-up is still due, else null. A failed read shows nothing. */
export async function duePopup(
  userId: string,
  spaceId: string,
  day: string,
  ids: readonly string[],
): Promise<(() => void) | null> {
  try {
    const { due, next } = popupSeen(await AsyncStorage.getItem(key(userId, spaceId)), day, ids);
    if (!due) return null;
    return () => void AsyncStorage.setItem(key(userId, spaceId), next).catch(() => {});
  } catch {
    return null;
  }
}
