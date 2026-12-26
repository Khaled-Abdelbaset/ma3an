import type { secretsAr } from './secrets.ar';

/** MA3-322 (V6-7): the tabs and months of the secrets history. */
export const secretsEn: Record<keyof typeof secretsAr, string> = {
  'secret.tabsLabel': 'Whose secrets?',
  'secret.tab.all': 'All',
  'secret.tab.mine': 'From me',
  'secret.tab.theirs': 'From {name}',
  'secret.tabEmpty': 'Nothing here yet',
  'secret.monthA11y': '{month}, secrets: {count}',
};
