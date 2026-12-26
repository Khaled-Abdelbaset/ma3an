import type { chatThemeAr } from './chat-theme.ar';

/** V6-6: the chat's shared theme. */
export const chatThemeEn: Record<keyof typeof chatThemeAr, string> = {
  'chatTheme.title': 'Chat theme',
  'chatTheme.shared': 'The theme is for you both: a change shows for your partner too.',
  'chatTheme.none': 'Follow mood',
  'chatTheme.blue': 'Blue',
  'chatTheme.green': 'Green',
  'chatTheme.lavender': 'Lavender',
  'chatTheme.sunset': 'Sunset',
  'chatTheme.graphite': 'Graphite',
  'chatTheme.custom': 'Or pick any colour',
  'chatTheme.previewTheirs': 'I missed you',
  'chatTheme.previewMine': 'I missed you more',
  'chatTheme.failed': "Couldn't save the theme. Check the internet and try again.",
};
