/** Living in a past month again: swipe through its days, or press play and watch. */
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { longDay } from '@/features/dates/format';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useTranslation } from '@/i18n';
import { toLocalDateString } from '@/lib/date';

import { skyFor, walkDays } from '../logic';
import type { SitCycle } from '../types';
import { usePastMonths, useSitMonth } from '../use-past';
import { ItemCard } from './item-card';
import { MonthSummary } from './month-summary';
import { NIGHT, SitWorld } from './sit-world';
import { useFilm } from './use-film';

const PAGE_MS = 3500;

function Walk({ spaceId, cycle }: { spaceId: string; cycle: SitCycle }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { t } = useTranslation();
  const { partnerName } = useCoupleRoom(spaceId);
  const month = useSitMonth(spaceId, cycle.id);
  const [page, setPage] = useState(0);
  const [film, setFilm] = useState(false);
  const list = useRef<FlatList<number>>(null);

  const from = toLocalDateString(new Date(cycle.createdAt));
  const to = toLocalDateString(new Date(cycle.endedAt ?? cycle.createdAt));
  const items = useMemo(() => month.data?.items ?? [], [month.data]);
  const days = useMemo(() => walkDays(items, from, to, film), [items, from, to, film]);
  // One page a day, and the sit-down itself at the end.
  const pages = useMemo(() => Array.from({ length: days.length + 1 }, (_, i) => i), [days.length]);

  const turn = useCallback((next: number) => {
    setPage(next);
    list.current?.scrollToIndex({ index: next, animated: true });
  }, []);
  // A day with nothing on it passes quickly.
  const ms = days[page]?.items.length ? PAGE_MS : PAGE_MS / 3;
  const player = useFilm(pages.length, page, turn, ms);

  const day = days[Math.min(page, days.length - 1)]?.day ?? to;

  return (
    <View style={styles.screen}>
      <SitWorld
        days={days.slice(0, page + 1)}
        today={day}
        from={days[0]?.day ?? from}
        to={to}
        sky={skyFor(page, pages.length)}
      />
      <View style={[styles.head, { paddingTop: insets.top + Spacing.two }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={() => router.back()}
          style={styles.back}
        >
          <Icon name="arrow-left" size={24} color={NIGHT.text} />
        </Pressable>
        <AppText variant="heading" style={styles.text}>
          {page < days.length ? longDay(day) : t('sit.walk.theDay')}
        </AppText>
      </View>
      {month.isLoading ? <ActivityIndicator color={NIGHT.text} /> : null}
      <FlatList
        ref={list}
        data={pages}
        keyExtractor={(index) => String(index)}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialNumToRender={1}
        windowSize={3}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        onScrollBeginDrag={player.stop}
        onMomentumScrollEnd={(event) =>
          setPage(Math.round(Math.abs(event.nativeEvent.contentOffset.x) / width))
        }
        renderItem={({ item: index }) => (
          <ScrollView style={{ width }} contentContainerStyle={styles.page}>
            {index < days.length ? (
              days[index].items.map((item) => (
                <ItemCard
                  key={item.id}
                  spaceId={spaceId}
                  item={item}
                  who={item.mine ? t('sit.promise.me') : partnerName}
                >
                  {item.shownAt ? null : (
                    <AppText variant="caption" color="textSecondary">
                      {t('sit.day.private')}
                    </AppText>
                  )}
                </ItemCard>
              ))
            ) : (
              <MonthSummary
                spaceId={spaceId}
                items={items}
                promises={month.data?.promises ?? []}
                userId={month.userId}
                partnerName={partnerName}
              />
            )}
          </ScrollView>
        )}
      />
      <View style={[styles.foot, { paddingBottom: insets.bottom + Spacing.two }]}>
        <Button
          title={t(player.playing ? 'sit.walk.pause' : 'sit.walk.play')}
          icon={player.playing ? 'pause' : 'play'}
          onPress={() => {
            if (player.playing) return player.stop();
            if (!film) turn(0);
            setFilm(true);
            player.play();
          }}
        />
      </View>
    </View>
  );
}

export function SitWalkScreen({ spaceId, cycleId }: { spaceId: string; cycleId: string }) {
  const router = useRouter();
  const { t } = useTranslation();
  const months = usePastMonths(spaceId);
  const cycle = months.data?.find((month) => month.id === cycleId);
  if (cycle) return <Walk spaceId={spaceId} cycle={cycle} />;
  return (
    <View style={[styles.screen, styles.middle]}>
      {months.isFetching ? (
        <ActivityIndicator color={NIGHT.text} />
      ) : (
        <>
          <AppText style={styles.text}>{months.error?.message ?? t('sit.walk.gone')}</AppText>
          <Button title={t('common.back')} onPress={() => router.back()} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: NIGHT.top },
  middle: { alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  head: { alignItems: 'center', paddingBottom: Spacing.two },
  back: { position: 'absolute', start: Spacing.three, bottom: 0, padding: Spacing.two },
  text: { color: NIGHT.text, textAlign: 'center' },
  page: { padding: Spacing.three, gap: Spacing.two },
  foot: { alignItems: 'center' },
});
