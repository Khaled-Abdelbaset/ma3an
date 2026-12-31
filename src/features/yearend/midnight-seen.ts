/** Which years' midnight surprise this phone has already shown. */
import AsyncStorage from '@react-native-async-storage/async-storage';

const keyOf = (spaceId: string, year: number) => `ma3an.yearend.midnight.${spaceId}.${year}`;

/** When storage cannot be read it counts as seen: better quiet than again at every opening. */
export async function midnightSeen(spaceId: string, year: number): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(keyOf(spaceId, year))) !== null;
  } catch {
    return true;
  }
}

export const markMidnightSeen = (spaceId: string, year: number): Promise<void> =>
  AsyncStorage.setItem(keyOf(spaceId, year), '1').catch(() => undefined);
