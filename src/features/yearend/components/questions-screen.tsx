/** My three questions for my partner, and theirs waiting for my answers. */
import { useRouter, type Href } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Banner, OptionRow, WarmScreen, WarmTitle } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import { QUESTIONS_MAX, mineOf, questionsForMe } from '../logic';
import { useYearEnd } from '../use-yearend';

const SLOTS = Array.from({ length: QUESTIONS_MAX }, (_, i) => i + 1);

export function YearQuestionsScreen({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const year = useYearEnd(spaceId);
  const number = year.window?.year ?? 0;
  const mine = mineOf(year.items, number).filter((item) => item.kind === 'question');
  const theirs = questionsForMe(year.items, number);
  const add = (query: string) =>
    router.push(`/spaces/${spaceId}/room-yearend-add?${query}` as Href);

  return (
    <WarmScreen>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
        ]}
      >
        <WarmTitle
          title={t('year.questions.title')}
          subtitle={t('year.questions.seen')}
          onBack={() => router.back()}
        />
        {year.error ? <Banner tone="error" message={year.error} /> : null}

        <AppText variant="bodyStrong" accessibilityRole="header">
          {t('year.questions.theirs')}
        </AppText>
        {theirs.length === 0 ? (
          <AppText color="textSecondary">{t('year.questions.none')}</AppText>
        ) : null}
        {theirs.map(({ question, answer }) => (
          <OptionRow
            key={question.id}
            icon={answer ? 'comment-check-outline' : 'comment-question-outline'}
            title={question.value?.text ?? ''}
            detail={answer?.value?.text ?? t('year.questions.answer')}
            onPress={() => add(`kind=answer&slot=${question.slot}&ref=${question.id}`)}
          />
        ))}

        <AppText variant="bodyStrong" accessibilityRole="header">
          {t('year.questions.mine')}
        </AppText>
        {SLOTS.map((slot) => {
          const question = mine.find((item) => item.slot === slot);
          return (
            <OptionRow
              key={slot}
              icon={question ? 'comment-question-outline' : 'plus'}
              title={question?.value?.text ?? t('year.questions.ask')}
              onPress={() => add(`kind=question&slot=${slot}`)}
            />
          );
        })}
      </ScrollView>
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
});
