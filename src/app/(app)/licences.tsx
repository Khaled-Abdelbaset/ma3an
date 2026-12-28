import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, WarmScreen, WarmTitle } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { LICENCE_TEXTS } from '@/features/licences/texts';
import { PROVIDERS } from '@/features/room/stickers/online/registry';
import { useStickerPacks } from '@/features/room/stickers/use-sticker-packs';
import { useTranslation } from '@/i18n/use-translation';

/** MA3-181: the notices of the sticker art, and the full licence texts. */
export default function LicencesScreen() {
  const router = useRouter();
  const { t, language } = useTranslation();
  const { packs } = useStickerPacks();
  // One line per credit, naming every pack it covers.
  const credits = new Map<string, string[]>();
  for (const pack of packs) {
    const title = language === 'ar' ? pack.titleAr : pack.titleEn;
    credits.set(pack.credit, [...(credits.get(pack.credit) ?? []), title]);
  }

  return (
    <WarmScreen>
      <SafeAreaView style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content}>
          <WarmTitle title={t('licences.title')} onBack={() => router.back()} />
          <AppText>{t('licences.noto')}</AppText>
          {PROVIDERS.map((provider) => (
            <AppText key={provider.prefix}>{provider.credit}</AppText>
          ))}
          {[...credits].map(([credit, titles]) => (
            <AppText
              key={credit}
            >{`${titles.join(language === 'ar' ? '، ' : ', ')}: ${credit}`}</AppText>
          ))}
          {LICENCE_TEXTS.map((licence) => (
            <View key={licence.title} style={styles.section}>
              <AppText variant="heading" accessibilityRole="header" style={styles.english}>
                {licence.title}
              </AppText>
              <AppText variant="caption" color="textSecondary" style={styles.english}>
                {licence.text}
              </AppText>
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.five },
  section: { gap: Spacing.two },
  english: { writingDirection: 'ltr', textAlign: 'left' },
});
