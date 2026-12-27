/** The film of our year: a month a page, oldest first, only what we both saw. */
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, ScreenHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { longDay } from '@/features/dates/format';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useTranslation } from '@/i18n';

import { YEAR } from '../logic';
import type { SitCycle } from '../types';
import { usePastMonths, useSitMonth } from '../use-past';
import { MonthSummary } from './month-summary';
import { useFilm } from './use-film';

const PAGE_MS = 7000;

function MonthPage({ spaceId, cycle, width }: { spaceId: string; cycle: SitCycle; width: number }) {
  const { partnerName } = useCoupleRoom(spaceId);
  const month = useSitMonth(spaceId, cycle.id);
  return (
    <ScrollView style={{ width }} contentContainerStyle={styles.page}>
      <AppText variant="title" style={styles.center}>
        {longDay(cycle.plannedDay)}
      </AppText>
      {month.isLoading ? <ActivityIndicator /> : null}
      {month.error ? <AppText color="error">{month.error.message}</AppText> : null}
      {month.data ? (
        <MonthSummary
          spaceId={spaceId}
          items={month.data.items}
          promises={month.data.promises}
          userId={month.userId}
          partnerName={partnerName}
        />
      ) : null}
    </ScrollView>
  );
}

export function SitYearScreen({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { t } = useTranslation();
  const months = usePastMonths(spaceId);
  const year = (months.data ?? []).slice(0, YEAR).reverse();
  const [page, setPage] = useState(0);
  const list = useRef<FlatList<SitCycle>>(null);
  const turn = useCallback((next: number) => {
    setPage(next);
    list.current?.scrollToIndex({ index: next, animated: true });
  }, []);
  const film = useFilm(year.length, page, turn, PAGE_MS);
  const { play } = film;

  // It is a film: it starts by itself once the months are here.
  const started = useRef(false);
  useEffect(() => {
    if (year.length && !started.current) {
      started.current = true;
      play();
    }
  }, [year.length, play]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + Spacing.two }]}>
      <View style={styles.head}>
        <ScreenHeader title={t('sit.year.title')} onBack={() => router.back()} />
      </View>
      {months.isLoading ? <ActivityIndicator /> : null}
      <FlatList
        ref={list}
        data={year}
        keyExtractor={(cycle) => cycle.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialNumToRender={1}
        windowSize={3}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        onScrollBeginDrag={film.stop}
        onMomentumScrollEnd={(event) =>
          setPage(Math.round(Math.abs(event.nativeEvent.contentOffset.x) / width))
        }
        renderItem={({ item }) => <MonthPage spaceId={spaceId} cycle={item} width={width} />}
      />
      <View style={[styles.foot, { paddingBottom: insets.bottom + Spacing.two }]}>
        <Button
          title={t(film.playing ? 'sit.walk.pause' : 'sit.walk.play')}
          icon={film.playing ? 'pause' : 'play'}
          onPress={film.playing ? film.stop : film.play}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  head: { paddingHorizontal: Spacing.three },
  center: { textAlign: 'center' },
  page: { padding: Spacing.three, gap: Spacing.three },
  foot: { alignItems: 'center' },
});
