import type { secretsAr } from './secrets.ar';
import type { MessageValue } from './types';

/** MA3-322 (V6-7): the tabs and months of the secrets history. */
export const secretsEn: Record<keyof typeof secretsAr, MessageValue> = {
  'secret.tabsLabel': 'Whose secrets?',
  'secret.tab.all': 'All',
  'secret.tab.mine': 'From me',
  'secret.tab.theirs': 'From {name}',
  'secret.tabEmpty': 'Nothing here yet',
  'secret.monthA11y': '{month}, secrets: {count}',
  // V6-8: several openings.
  'secret.mode.opens': 'A few times',
  'secret.mode.opensHint': 'They can open it again from the history',
  'secret.opens': { one: '{count} time', other: '{count} times' },
  'secret.opensLess': 'Fewer times',
  'secret.opensMore': 'More times',
  'secret.opensLeft': 'Opens left: {n}',
  'secret.openAgain': 'Open again ({n} left)',
  'secret.rule.opens': 'Opens left after this one: {n}. {name} will see that you opened it.',
  'secret.sentOpens': 'It is on its way. Only {name} can open it, up to {n} times.',
  // V6-9: a voice plays only when asked.
  'secret.voice.play': 'Play',
  'secret.voice.pause': 'Pause',
  'secret.voice.tap': 'Tap the button to hear it',
  // The warm look: the seal sends.
  'secret.holdToSend': 'Press and hold the seal to send it',
};
