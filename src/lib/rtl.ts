import { I18nManager } from 'react-native';

import { isRTLLanguage } from '@/i18n/core';
import type { Language } from '@/i18n/types';

/**
 * Makes the native layout direction match `language`: right-to-left for Arabic, left-to-right
 * for English. `allowRTL` and `forceRTL` are stored natively and apply from the next app start,
 * so after a switch the app has to be closed and reopened. Returns true when that is needed.
 */
export function applyDirection(language: Language): boolean {
  const rtl = isRTLLanguage(language);
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  return I18nManager.isRTL !== rtl;
}

/**
 * Where text starts. React Native does not mirror `textAlign: 'left' | 'right'`, so inputs use
 * this instead of a hardcoded side. It is read once at load: the direction cannot change while
 * the app runs.
 */
export const START_ALIGN: 'left' | 'right' = I18nManager.isRTL ? 'right' : 'left';
