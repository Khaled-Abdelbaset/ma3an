export {
  formatNumberFor,
  getLanguage,
  isRTLLanguage,
  pluralCategory,
  setActiveLanguage,
  t,
  translate,
  type MessageKey,
} from './core';
// Storage (AsyncStorage) is imported from './storage' directly so this index stays pure for tests.
export { detectDeviceLanguage } from './device-language';
export { DEFAULT_LANGUAGE, LANGUAGES, type Language, type Params } from './types';
export { useTranslation } from './use-translation';
