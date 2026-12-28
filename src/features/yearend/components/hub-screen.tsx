/** The year-end's first screen: what I can still add, or, from 11 PM, the way to the report. */
import { useRouter, type Href } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  Candle,
  Entrance,
  OptionRow,
  WarmButton,
  WarmScreen,
  WarmTitle,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

import { KIND_ICON, kindHint, kindTitle, timeLeftText } from '../format';
import { SINGLE_KINDS, mineOf, progressOf, revealedYears } from '../logic';
import { useYearEnd } from '../use-yearend';

export function YearHubScreen({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const year = useYearEnd(spaceId);
  const { window, phase, now } = year;
  const go = (path: string) => router.push(`/spaces/${spaceId}/${path}` as Href);
  const mine = window ? mineOf(year.items, window.year) : [];
  const progress = window ? progressOf(year.items, window.year) : null;
  const past = revealedYears(year.years, now);
  // "Africa/Cairo" reads as "Cairo".
  const zone = window?.timeZone.split('/').pop()?.replace(/_/g, ' ') ?? '';

  return (
    <WarmScreen>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
        ]}
      >
        <WarmTitle
          title={t('year.title')}
          subtitle={t('year.hub.subtitle')}
          onBack={() => router.back()}
        />
        {year.error ? (
          <>
            <Banner tone="error" message={year.error} />
            <Button title={t('common.retry')} variant="ghost" onPress={year.reload} />
          </>
        ) : null}
        <Candle />

        {year.ready && !window ? (
          <AppText variant="bodyStrong" style={styles.center}>
            {t('year.hub.notYet')}
          </AppText>
        ) : null}

        {window && phase === 'adding' && progress ? (
          <>
            <AppText variant="title" style={styles.center}>
              {timeLeftText(Date.parse(window.revealAt), now)}
            </AppText>
            <AppText variant="caption" color="textSecondary" style={styles.center}>
              {t('year.hub.zone', { zone })}
            </AppText>
            <AppText variant="caption" color="textSecondary" style={styles.center}>
              {t('year.hub.progress', {
                done: formatNumber(progress.done),
                total: formatNumber(progress.total),
              })}
            </AppText>
            <Entrance index={0}>
              <OptionRow
                icon={KIND_ICON.photo}
                title={t(kindTitle('photo'))}
                detail={
                  progress.photos
                    ? `${formatNumber(progress.photos)} / ${formatNumber(12)}`
                    : t(kindHint('photo'))
                }
                onPress={() => go('room-yearend-photos')}
              />
            </Entrance>
            <Entrance index={1}>
              <OptionRow
                icon={KIND_ICON.question}
                title={t(kindTitle('question'))}
                detail={t(kindHint('question'))}
                onPress={() => go('room-yearend-questions')}
              />
            </Entrance>
            {SINGLE_KINDS.map((kind, i) => {
              const added = mine.some((item) => item.kind === kind);
              return (
                <Entrance key={kind} index={i + 2}>
                  <OptionRow
                    icon={added ? 'check-circle-outline' : KIND_ICON[kind]}
                    title={t(kindTitle(kind))}
                    detail={t(added ? 'year.hub.added' : kindHint(kind))}
                    onPress={() => go(`room-yearend-add?kind=${kind}`)}
                  />
                </Entrance>
              );
            })}
          </>
        ) : null}

        {window && (phase === 'revealed' || phase === 'midnight') ? (
          <>
            <AppText variant="title" style={styles.center}>
              {t('year.hub.ready')}
            </AppText>
            <WarmButton
              title={t('year.hub.openReport')}
              onPress={() => go(`room-year-report?year=${window.year}`)}
            />
            <Button
              title={t(phase === 'midnight' ? 'year.hub.midnightOpen' : 'year.hub.midnightWait')}
              variant="secondary"
              onPress={() => go(`room-year-midnight?year=${window.year}`)}
            />
          </>
        ) : null}

        {past.length ? (
          <Button
            title={t('year.hub.shelf')}
            icon="bookshelf"
            variant="ghost"
            onPress={() => go('room-year-shelf')}
          />
        ) : null}
      </ScrollView>
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  center: { textAlign: 'center' },
});
