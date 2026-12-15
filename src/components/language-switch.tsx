import { useState } from 'react';
import { Alert, DevSettings, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { getLanguage, t, LANGUAGES, type Language } from '@/i18n';
import { saveLanguage } from '@/i18n/storage';
import { restartMessage, restartTitle } from '@/i18n/restart';
import { useTheme } from '@/hooks/use-theme';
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

/** Full control for the profile screen: both languages as options, with a hint underneath. */
export function LanguageSwitch() {
  const theme = useTheme();
  const { chosen, pending, choose } = useLanguageChoice();

  return (
    <ThemedView style={styles.box}>
      <ThemedText type="subtitle" style={styles.title}>
        {t('language.title')}
      </ThemedText>
      <ThemedView style={styles.row}>
        {LANGUAGES.map((language) => {
          const selected = language === chosen;
          return (
            <Pressable
              key={language}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => choose(language)}
              style={[
                styles.option,
                { backgroundColor: selected ? '#3c87f7' : theme.backgroundElement },
              ]}
            >
              <ThemedText type="smallBold" style={selected ? styles.selectedText : undefined}>
                {NAMES[language]}
              </ThemedText>
            </Pressable>
          );
        })}
      </ThemedView>
      <ThemedText type="small" themeColor="textSecondary">
        {pending ? restartMessage() : t('language.hint')}
      </ThemedText>
    </ThemedView>
  );
}

/** Small link for the sign-in and sign-up screens: shows the other language's name. */
export function LanguageLink() {
  const { chosen, pending, choose } = useLanguageChoice();
  const other: Language = chosen === 'ar' ? 'en' : 'ar';

  return (
    <ThemedView style={styles.linkBox}>
      <Pressable accessibilityRole="button" onPress={() => choose(other)} hitSlop={8}>
        <ThemedText type="linkPrimary">{NAMES[other]}</ThemedText>
      </Pressable>
      {pending ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {restartMessage()}
        </ThemedText>
      ) : null}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two },
  title: { fontSize: 18, lineHeight: 28 },
  row: { flexDirection: 'row', gap: Spacing.two },
  option: { flex: 1, borderRadius: 12, paddingVertical: Spacing.three, alignItems: 'center' },
  selectedText: { color: '#ffffff' },
  linkBox: { alignItems: 'flex-end', gap: Spacing.one },
  center: { textAlign: 'center' },
});
