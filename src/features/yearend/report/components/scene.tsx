/** MA3-322: one step of the report, drawn. */
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';

import { AppText, Candle, Entrance, GlowIcon, WarmCard, useWarm } from '@/components/ui';
import { Radius, Spacing, FontFamily } from '@/constants/theme';
import { Envelope } from '@/features/secret/components/envelope';
import { useTranslation } from '@/i18n';

import { SIDES, type Step } from '../steps';
import type { Side, YearNumbers, YearReport } from '../types';
import { Letter, Photos, Screenshot, Video, Voice } from './media-scenes';
import { Heading, Ink, Paper } from './parts';

type Props = {
  step: Step;
  report: YearReport;
  /** Play-by-itself mode: envelopes open and sounds start on their own. */
  auto: boolean;
  renderVideo?: (uri: string | number) => ReactNode;
  asksLastPhoto?: boolean;
};

export function Scene({ step, report, auto, renderVideo, asksLastPhoto }: Props) {
  const { t, formatNumber, language } = useTranslation();
  const warm = useWarm();
  const name = (side: Side) => report[side].name;
  const whose = (side: Side) =>
    side === 'partner'
      ? t('yearReport.fromThem', { name: name('partner') })
      : t('yearReport.fromMe', { name: name('partner') });
  // The year is written without a thousands separator.
  const year = formatNumber(report.year).replace(/[,٬]/g, '');

  /** The two of us side by side. */
  const pair = (draw: (side: Side) => ReactNode, has: (side: Side) => unknown) => (
    <View style={styles.pair}>
      {SIDES.filter(has).map((side, i) => (
        <Entrance key={side} index={i + 1} style={styles.half}>
          <WarmCard style={styles.cell}>
            <AppText variant="label" style={{ color: warm.accent }}>
              {side === 'me' ? t('yearReport.you') : name(side)}
            </AppText>
            {draw(side)}
          </WarmCard>
        </Entrance>
      ))}
    </View>
  );

  switch (step.kind) {
    case 'cover':
      return (
        <>
          <Candle size={96} />
          <Heading
            title={t('yearReport.cover', { year })}
            detail={t('yearReport.coverSub', { me: name('me'), partner: name('partner') })}
          />
        </>
      );
    case 'photos':
      return (
        <>
          <Heading title={t('yearReport.photos')} detail={whose(step.from)} />
          <Photos photos={report[step.from].photos!} />
        </>
      );
    case 'letter':
      return (
        <>
          <Heading title={t('yearReport.letter')} detail={whose(step.from)} />
          <Letter text={report[step.from].letter!} auto={auto} />
        </>
      );
    case 'screenshot':
      return (
        <>
          <Heading title={t('yearReport.screenshot')} detail={whose(step.from)} />
          <Screenshot shot={report[step.from].screenshot!} />
        </>
      );
    case 'voice':
      return (
        <>
          <Heading title={t('yearReport.voice')} detail={whose(step.from)} />
          <Voice voice={report[step.from].voice!} auto={auto} />
        </>
      );
    case 'video': {
      const video = report[step.from].video!;
      return (
        <>
          <Heading title={t('yearReport.video')} detail={whose(step.from)} />
          <Video video={video} player={renderVideo?.(video.source)} />
        </>
      );
    }
    case 'song':
      return (
        <>
          <GlowIcon icon="music" />
          <Heading title={t('yearReport.song')} detail={t('yearReport.songSub')} />
          {pair(
            (side) => (
              <AppText variant="heading" style={styles.center}>
                {report[side].song!.title}
              </AppText>
            ),
            (side) => report[side].song,
          )}
        </>
      );
    case 'word':
      return (
        <>
          <Heading title={t('yearReport.word')} />
          {pair(
            (side) => (
              <AppText style={styles.word}>{report[side].word}</AppText>
            ),
            (side) => report[side].word?.trim(),
          )}
        </>
      );
    case 'quiz':
      return (
        <>
          <Heading title={t('yearReport.quiz')} />
          {SIDES.flatMap((side) =>
            (report[side].quiz ?? []).map((item, i) => (
              <Entrance key={item.id} index={i + 1} style={styles.stretch}>
                <Paper tilt={side === 'me' ? 1 : -1}>
                  <Ink muted>
                    {t('yearReport.asked', { name: name(side) })}: {item.question}
                  </Ink>
                  <Ink>{item.answer}</Ink>
                </Paper>
              </Entrance>
            )),
          )}
        </>
      );
    case 'capsule':
      return (
        <>
          <Heading title={t('yearReport.capsule')} />
          {report.openedCapsules?.map((capsule, i) => (
            <Entrance key={i} index={i + 1} style={styles.stretch}>
              <Paper>
                <Ink muted>
                  {t('yearReport.capsuleOpened')} · {name(capsule.from)}
                </Ink>
                <Ink>{capsule.text}</Ink>
              </Paper>
            </Entrance>
          ))}
          {SIDES.some((side) => report[side].capsuleSealed) ? (
            <Entrance index={2} style={styles.sealed}>
              <Envelope width={180} />
              <AppText variant="caption" color="textSecondary" style={styles.center}>
                {t('yearReport.capsuleSealed')}
              </AppText>
            </Entrance>
          ) : null}
        </>
      );
    case 'thanks':
      return (
        <>
          <GlowIcon icon="hand-heart" />
          <Heading title={t('yearReport.thanks')} detail={whose(step.from)} />
          <Entrance index={1} style={styles.stretch}>
            <Paper>
              <Ink>{report[step.from].thanks}</Ink>
            </Paper>
          </Entrance>
        </>
      );
    case 'goal':
      return (
        <>
          <GlowIcon icon="flag-variant" />
          <Heading title={t('yearReport.goal')} />
          {pair(
            (side) => (
              <AppText variant="heading" style={styles.center}>
                {report[side].goal}
              </AppText>
            ),
            (side) => report[side].goal?.trim(),
          )}
        </>
      );
    case 'numbers':
      return <Numbers numbers={report.numbers!} language={language} />;
    case 'predictions':
      return (
        <>
          <GlowIcon icon="crystal-ball" />
          <Heading title={t('yearReport.predictions')} />
          {pair(
            (side) =>
              report[side].predictions!.map((line) => (
                <AppText key={line} style={styles.center}>
                  {line}
                </AppText>
              )),
            (side) => report[side].predictions?.length,
          )}
        </>
      );
    case 'end':
      return (
        <>
          <Candle size={96} />
          <Heading title={t('yearReport.end')} detail={t('yearReport.endSub')} />
          {SIDES.filter((side) => report[side].lastPhoto).map((side, i) => (
            <Entrance key={side} index={i + 1} style={styles.stretch}>
              <Paper tilt={i ? 1.5 : -1.5}>
                <Image
                  source={report[side].lastPhoto!.source}
                  style={styles.last}
                  contentFit="cover"
                  accessibilityLabel={t('yearReport.lastPhoto')}
                />
                <Ink muted>{t('yearReport.lastPhoto')}</Ink>
                {report[side].lastPhoto!.caption?.trim() ? (
                  <Ink>{report[side].lastPhoto!.caption}</Ink>
                ) : null}
              </Paper>
            </Entrance>
          ))}
          {asksLastPhoto ? (
            <Entrance index={3} style={styles.sealed}>
              <GlowIcon icon="camera" />
              <AppText style={styles.center}>{t('yearReport.askLast')}</AppText>
            </Entrance>
          ) : null}
        </>
      );
  }
}

const COUNTS = ['daysTogether', 'messages', 'memories', 'voiceNotes'] as const;

function Numbers({ numbers, language }: { numbers: YearNumbers; language: 'ar' | 'en' }) {
  const { t, formatNumber } = useTranslation();
  const warm = useWarm();
  const day = numbers.lovedDay;
  const [y, m, d] = day?.date.split('-').map(Number) ?? [];

  return (
    <>
      <Heading title={t('yearReport.numbers')} />
      <View style={styles.pair}>
        {COUNTS.filter((key) => numbers[key]).map((key, i) => (
          <Entrance key={key} index={i + 1} style={styles.tile}>
            <WarmCard style={styles.cell}>
              <AppText style={[styles.word, { color: warm.accent }]}>
                {formatNumber(numbers[key]!)}
              </AppText>
              <AppText variant="caption" color="textSecondary">
                {t(`yearReport.${key}`)}
              </AppText>
            </WarmCard>
          </Entrance>
        ))}
      </View>
      {day ? (
        <Entrance index={5} style={styles.stretch}>
          <Paper>
            <Ink muted>{t('yearReport.lovedDay')}</Ink>
            <Ink>
              {new Date(y!, m! - 1, d).toLocaleDateString(language === 'ar' ? 'ar-EG' : 'en-US', {
                day: 'numeric',
                month: 'long',
              })}
            </Ink>
            {day.note ? <Ink muted>{day.note}</Ink> : null}
          </Paper>
        </Entrance>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  stretch: { alignSelf: 'stretch' },
  center: { textAlign: 'center' },
  pair: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.snug },
  half: { flex: 1, minWidth: 130 },
  tile: { width: '47%', flexGrow: 1 },
  cell: { flexGrow: 1, alignItems: 'center', gap: Spacing.two },
  last: { width: '100%', aspectRatio: 1, borderRadius: Radius.sm },
  sealed: { alignItems: 'center', gap: Spacing.three, paddingTop: Spacing.three },
  word: { fontFamily: FontFamily.love, fontSize: 30, lineHeight: 52, textAlign: 'center' },
});
