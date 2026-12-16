import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Banner, ScreenHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { POLICY } from '@/features/privacy/policy';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';

/** The privacy policy of docs/PRIVACY_POLICY.md in the app's language, with its draft notice. */
export default function PrivacyPolicyScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { t, language } = useTranslation();
  const policy = POLICY[language];

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader title={t('privacy.policy.row')} onBack={() => router.back()} />
        <Banner tone="warning" message={t('privacy.policy.draft')} />
        <AppText variant="title">{policy.title}</AppText>
        {policy.sections.map((section, index) => (
          <View key={section.heading ?? index} style={styles.section}>
            {section.heading ? (
              <AppText variant="heading" accessibilityRole="header">
                {section.heading}
              </AppText>
            ) : null}
            {section.items.map((item) => (
              <AppText key={item} variant="body">
                {item}
              </AppText>
            ))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.five },
  section: { gap: Spacing.two },
});
