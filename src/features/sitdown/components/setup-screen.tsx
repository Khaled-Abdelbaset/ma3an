/** The title and the day of the month, one question at a time. */
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  KeyboardScreen,
  TextField,
  useWarm,
  WarmButton,
  WarmCard,
  WarmScreen,
  WarmTitle,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useTranslation } from '@/i18n';

import { saveSitSettings } from '../api';
import { useSitDown } from '../use-sit-down';

const TITLE_MAX = 40;
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

export function SitSetupScreen({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const warm = useWarm();
  const { t, formatNumber } = useTranslation();
  const { alone } = useCoupleRoom(spaceId);
  const sit = useSitDown(spaceId);
  const [step, setStep] = useState<'title' | 'day'>('title');
  const [title, setTitle] = useState<string | null>(null);
  const [day, setDay] = useState<number | null>(null);

  const saved = sit.data?.settings;
  const shownTitle = title ?? saved?.title ?? t('sit.title');
  const shownDay = day ?? saved?.dayOfMonth ?? null;

  async function save() {
    if (!shownDay) return;
    const done = await sit.run(() =>
      saveSitSettings(spaceId, { title: shownTitle, dayOfMonth: shownDay }),
    );
    if (!done) return;
    sit.remind();
    router.back();
  }

  return (
    <WarmScreen>
      <KeyboardScreen
        style={styles.clear}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
        ]}
      >
        <WarmTitle
          title={shownTitle || t('sit.title')}
          onBack={() => (step === 'day' ? setStep('title') : router.back())}
        />
        {alone ? <Banner tone="warning" message={t('sit.errNoPartner')} /> : null}
        {sit.error ? <Banner tone="error" message={sit.error} /> : null}
        <AppText variant="title" accessibilityRole="header" style={styles.center}>
          {t(step === 'title' ? 'sit.setup.askTitle' : 'sit.setup.askDay')}
        </AppText>
        <AppText color="textSecondary" style={styles.center}>
          {t(step === 'title' ? 'sit.setup.titleHint' : 'sit.setup.dayHint')}
        </AppText>
        {step === 'title' ? (
          <>
            <TextField
              soft
              label={t('sit.setup.titleLabel')}
              value={shownTitle}
              onChangeText={setTitle}
              maxLength={TITLE_MAX}
            />
            <WarmButton
              title={t('sit.next')}
              disabled={!shownTitle.trim()}
              onPress={() => setStep('day')}
            />
          </>
        ) : (
          <>
            <WarmCard style={styles.days}>
              {DAYS.map((value) => (
                <Pressable
                  key={value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: shownDay === value }}
                  accessibilityLabel={formatNumber(value)}
                  onPress={() => setDay(value)}
                  style={[
                    styles.day,
                    { backgroundColor: shownDay === value ? warm.buttonBottom : warm.iconDisc },
                  ]}
                >
                  <AppText style={shownDay === value ? { color: warm.onButton } : undefined}>
                    {formatNumber(value)}
                  </AppText>
                </Pressable>
              ))}
            </WarmCard>
            <WarmButton
              title={t('sit.setup.save')}
              loading={sit.busy}
              disabled={!shownDay || alone}
              onPress={() => void save()}
            />
          </>
        )}
      </KeyboardScreen>
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  clear: { backgroundColor: 'transparent' },
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  center: { textAlign: 'center' },
  days: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  day: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
