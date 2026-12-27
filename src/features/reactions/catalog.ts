import { isSingleEmoji } from './emoji';

/**
 * The reactions the "More reactions" sheet shows, in its order. The database accepts any one
 * emoji (`set_reaction()`). All of these are old enough to draw on an older Android.
 */
export const REACTION_GROUPS = [
  {
    id: 'love',
    emojis: '❤️ 🧡 💛 💚 💙 💜 🤍 🖤 💕 💞 💓 💗 💖 💘 💝 😍 🥰 😘 😚 💋 💑 🌹',
  },
  { id: 'happy', emojis: '😀 😄 😁 😊 ☺️ 🙂 😉 😌 🤩 😎 🥳 😇 😮' },
  { id: 'hugs', emojis: '🤗 😢 😭 🥺 😔 😞 😥 💔 😴 🤒 😠 😡 🤬' },
  { id: 'funny', emojis: '😂 🤣 😆 😅 😜 😝 🤪 😏 🙃 🤭 🙈 😬' },
  { id: 'hands', emojis: '👍 👎 👏 🙌 🙏 🤝 💪 👌 ✌️ 🤞 👋 🤲' },
  { id: 'celebrate', emojis: '🎉 🎊 🎂 🎁 🎈 ✨ 🌟 🔥 💯 🏆 🍫 ☕' },
].map((group) => ({ id: group.id as ReactionGroup, emojis: group.emojis.split(' ') }));

export type ReactionGroup = 'love' | 'happy' | 'hugs' | 'funny' | 'hands' | 'celebrate';

export const ALL_REACTIONS: readonly string[] = REACTION_GROUPS.flatMap((group) => group.emojis);

/** How many recently used ones are kept. */
export const RECENT_MAX = 12;

/** The list with `emoji` moved to the front. */
export function withRecent(recent: readonly string[], emoji: string): string[] {
  return [emoji, ...recent.filter((other) => other !== emoji)].slice(0, RECENT_MAX);
}

/** What is read back from the phone: only single emojis, each once. */
export function parseRecent(stored: string | null): string[] {
  try {
    const list: unknown = JSON.parse(stored ?? '[]');
    if (!Array.isArray(list)) return [];
    const known = list.filter(isSingleEmoji);
    return [...new Set(known)].slice(0, RECENT_MAX);
  } catch {
    return [];
  }
}
