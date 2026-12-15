import { useState } from 'react';
import { Alert, DevSettings, Pressable, StyleSheet, View } from 'react-native';

import { AppText, SegmentedControl } from '@/components/ui';
import { MinTarget, Spacing } from '@/constants/theme';
import { getLanguage, t, LANGUAGES, type Language } from '@/i18n';
import { saveLanguage } from '@/i18n/storage';
import { restartMessage, restartTitle } from '@/i18n/restart';
import { applyDirection } from '@/lib/rtl';

/** Each language is always written in itself, so it can be found whichever one is showing. */
const NAMES: Record<Language, string> = { ar: 'العربية', en: 'English' };

/**
 * Saves the choice and prepares the native direction. The text and layout change the next time
 * the app starts (React Native cannot flip direction live), so we say so in both languages.
 */
function useLanguageChoice() {
  const [chosen, setChosen] = useState<Language>(getLanguage());
  const pending = chosen !== getLanguage();

  async function choose(language: Language) {
    if (language === chosen) return;
    try {
      await saveLanguage(language);
    } catch {
      Alert.alert(restartTitle(), t('language.saveFailed'));
      return;
    }
    applyDirection(language);
    setChosen(language);
    if (language === getLanguage()) return;
    Alert.alert(
      restartTitle(),
      restartMessage(),
      // A dev build can reload its JavaScript; a release build can only be reopened by hand.
      __DEV__
        ? [{ text: 'Reload (dev)', onPress: () => DevSettings.reload() }, { text: 'OK' }]
        : [{ text: 'OK' }],
    );
  }

  return { chosen, pending, choose };
}

/** Full control for the profile screen: both languages as a segmented control, with a hint. */
export function LanguageSwitch() {
  const { chosen, pending, choose } = useLanguageChoice();

  return (
    <View style={styles.box}>
      <SegmentedControl
        accessibilityLabel={t('language.title')}
        value={chosen}
        onChange={choose}
        options={LANGUAGES.map((language) => ({ value: language, label: NAMES[language] }))}
      />
      <AppText variant="caption" color="textSecondary">
        {pending ? restartMessage() : t('language.hint')}
      </AppText>
    </View>
  );
}

/** Small link for the sign-in and sign-up screens: shows the other language's name. */
export function LanguageLink() {
  const { chosen, pending, choose } = useLanguageChoice();
  const other: Language = chosen === 'ar' ? 'en' : 'ar';

  return (
    <View style={styles.linkBox}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={NAMES[other]}
        onPress={() => choose(other)}
        style={styles.link}
      >
        <AppText variant="label" color="primary">
          {NAMES[other]}
        </AppText>
      </Pressable>
      {pending ? (
        <AppText variant="caption" color="textSecondary" style={styles.center}>
          {restartMessage()}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two },
  linkBox: { alignItems: 'flex-end', gap: Spacing.one },
  link: { minHeight: MinTarget, minWidth: MinTarget, justifyContent: 'center' },
  center: { textAlign: 'center' },
});
