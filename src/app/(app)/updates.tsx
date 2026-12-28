import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Icon, WarmCard, WarmScreen, WarmTitle } from '@/components/ui';
import { useWarm } from '@/components/ui/warm';
import { Spacing } from '@/constants/theme';
import { history } from '@/features/whats-new/logic';
import { useTranslation } from '@/i18n/use-translation';
import { RELEASES } from '@/i18n/whats-new';
import { formatNumber } from '@/lib/format';

/** Every release, newest first: what the "what's new" pop-up said, kept to read again. */
export default function UpdatesScreen() {
  const router = useRouter();
  const warm = useWarm();
  const { t, language } = useTranslation();

  function day(date: string) {
    // Built from its parts: `new Date('YYYY-MM-DD')` is UTC, a day early west of it.
    const [year, month, dayOfMonth] = date.split('-').map(Number);
    return new Date(year, month - 1, dayOfMonth).toLocaleDateString(
      language === 'ar' ? 'ar-EG' : 'en-GB',
      { day: 'numeric', month: 'long', year: 'numeric' },
    );
  }

  return (
    <WarmScreen>
      <SafeAreaView style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content}>
          <WarmTitle title={t('updates.title')} onBack={() => router.back()} />
          {history(RELEASES).map(({ version, date, sections }) => (
            <WarmCard key={version} style={styles.card}>
              <View>
                <AppText variant="heading" accessibilityRole="header">
                  {t('updates.version', { version: formatNumber(version) })}
                </AppText>
                {date ? (
                  <AppText variant="caption" color="textSecondary">
                    {day(date)}
                  </AppText>
                ) : null}
              </View>
              {sections.map(({ group, notes }) => (
                <View key={group} style={styles.group}>
                  <AppText variant="label" color="textSecondary" accessibilityRole="header">
                    {t(`whatsNew.group.${group}`)}
                  </AppText>
                  {notes.map((note) => (
                    <View key={note.en} style={styles.row}>
                      <Icon name={note.icon} size={20} color={warm.accent} />
                      <AppText style={styles.flex}>{note[language]}</AppText>
                    </View>
                  ))}
                </View>
              ))}
            </WarmCard>
          ))}
        </ScrollView>
      </SafeAreaView>
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.five },
  card: { gap: Spacing.three },
  group: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
});
