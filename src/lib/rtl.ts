import { I18nManager } from 'react-native';

/**
 * The UI is Arabic, so the layout is always right-to-left, whatever the phone's language.
 *
 * `forceRTL` is stored natively and applies from the next app start, so on the very first
 * launch of a phone that isn't set to Arabic the layout flips after one restart.
 */
export function enableRTL() {
  I18nManager.allowRTL(true);
  if (!I18nManager.isRTL) {
    I18nManager.forceRTL(true);
  }
}
