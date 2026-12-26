import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from '@/lib/supabase';

import { themeColor } from './palette';

const keptKey = (spaceId: string) => `ma3an.chatTheme.${spaceId}`;

/** The theme as last seen on this phone, so the chat keeps it offline. */
async function kept(spaceId: string): Promise<string | null> {
  return themeColor(await AsyncStorage.getItem(keptKey(spaceId)).catch(() => null));
}

async function keep(spaceId: string, color: string | null): Promise<void> {
  const done = color
    ? AsyncStorage.setItem(keptKey(spaceId), color)
    : AsyncStorage.removeItem(keptKey(spaceId));
  await done.catch(() => {});
}

/**
 * Our chat's colour, or null for none. Never fails: without an answer (offline, or a server that
 * does not have the column yet) it is the last one seen.
 */
export async function loadChatTheme(spaceId: string): Promise<string | null> {
  try {
    const { data, error } = await supabase
      .from('spaces')
      .select('chat_theme')
      .eq('id', spaceId)
      .single();
    if (error) return await kept(spaceId);
    const color = themeColor(data.chat_theme);
    await keep(spaceId, color);
    return color;
  } catch {
    return kept(spaceId);
  }
}

/** Sets the colour for both of us, through `set_chat_theme()`; null goes back to none. */
export async function saveChatTheme(spaceId: string, color: string | null): Promise<boolean> {
  try {
    const { error } = await supabase.rpc('set_chat_theme', { p_space: spaceId, p_color: color });
    if (error) return false;
    await keep(spaceId, color);
    return true;
  } catch {
    return false;
  }
}
