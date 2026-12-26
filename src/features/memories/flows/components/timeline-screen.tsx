import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Banner, Button, EmptyState, Icon, ScreenHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useLocalDay } from '@/features/dates/use-dates';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

import type { Memory } from '../../types';
import { useMemories } from '../../use-memories';
import { KIND_ICON, clockText, monthName, yearText } from '../format';
import { timelineRows, type TimelineRow } from '../logic';
import { OnThisDayCard } from './on-this-day-card';
import { INK, Paper } from './paper';

/** One keepsake tied to the rope. */
function Hanging({ memory, tilt, onPress }: { memory: Memory; tilt: 1 | -1; onPress: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const today = useLocalDay();
  const letter = memory.kind === 'letter';
  const title = memory.title ?? t('memories.flow.timeline.sealedLetter');
  const date = formatNumber(Number(memory.day.slice(8)));
  const plan = memory.day > today;

  return (
    <View style={styles.row}>
      <View style={styles.side}>
        <View style={[styles.string, { backgroundColor: INK.rope }]} />
        <View style={[styles.knot, { backgroundColor: theme.background }]}>
          {/* A day still to come is a bud. */}
          <Icon name={plan ? 'sprout' : 'heart'} size={18} color={INK.rose} />
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${date} ${monthName(Number(memory.day.slice(5, 7)))}: ${title}`}
        onPress={onPress}
        style={styles.body}
      >
        <Paper tilt={tilt} style={styles.card}>
          {memory.photoUri && !letter ? (
            <Image source={{ uri: memory.photoUri }} style={styles.thumb} contentFit="cover" />
          ) : (
            <View style={[styles.thumb, styles.blank]}>
              <Icon
                name={memory.locked ? 'email-seal-outline' : KIND_ICON[memory.kind]}
                size={30}
                color={INK.rose}
              />
            </View>
          )}
          <View style={styles.texts}>
            <AppText variant="bodyStrong" numberOfLines={2} style={{ color: INK.ink }}>
              {title}
            </AppText>
            <AppText variant="caption" style={{ color: INK.soft }}>
              {date} {monthName(Number(memory.day.slice(5, 7)))}
              {memory.time ? ` · ${clockText(memory.time)}` : ''}
              {plan && !letter ? ` · ${t('memories.flow.timeline.planned')}` : ''}
            </AppText>
          </View>
        </Paper>
      </Pressable>
    </View>
  );
}

/** Every memory by month and year, newest first, under today's look back. */
export function TimelineScreen({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const { t } = useTranslation();
  useCoupleRoom(spaceId);
  const data = useMemories(spaceId);
  const rows = timelineRows(data.memories);

  const open = (id: string) => router.push(`/spaces/${spaceId}/room-memory?memoryId=${id}` as Href);

  function render({ item }: { item: TimelineRow }) {
    if (item.type === 'memory') {
      return <Hanging memory={item.memory} tilt={item.tilt} onPress={() => open(item.memory.id)} />;
    }
    return (
      <View style={styles.heading}>
        {item.newYear ? (
          <AppText variant="display" color="coupleText" accessibilityRole="header">
            {yearText(item.year)}
          </AppText>
        ) : null}
        <AppText variant="heading" color="textSecondary" accessibilityRole="header">
          {monthName(item.month)}
        </AppText>
      </View>
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
      ]}
      data={rows}
      keyExtractor={(row) => row.key}
      renderItem={render}
      ListHeaderComponent={
        <View style={styles.header}>
          <ScreenHeader title={t('memories.flow.timeline.title')} onBack={() => router.back()} />
          {data.error ? (
            <>
              <Banner tone="error" message={data.error} />
              <Button title={t('common.retry')} variant="ghost" onPress={data.reload} />
            </>
          ) : null}
          <OnThisDayCard spaceId={spaceId} memories={data.memories} limit={3} />
        </View>
      }
      ListEmptyComponent={
        data.loading ? (
          <ActivityIndicator color={theme.primary} accessibilityLabel={t('polish.loading')} />
        ) : data.error ? undefined : (
          <EmptyState
            icon="leaf"
            title={t('memories.flow.timeline.empty')}
            actionLabel={t('memories.flow.timeline.add')}
            onAction={() => router.push(`/spaces/${spaceId}/room-memories-add` as Href)}
          />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.three },
  header: { gap: Spacing.three, paddingBottom: Spacing.two },
  heading: { paddingTop: Spacing.three, paddingBottom: Spacing.one },
  row: { flexDirection: 'row', gap: Spacing.two },
  side: { width: 28, alignItems: 'center', justifyContent: 'center' },
  string: { position: 'absolute', top: 0, bottom: 0, width: 2 },
  knot: { padding: 3, borderRadius: 999 },
  body: { flex: 1, paddingVertical: Spacing.two },
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.snug },
  thumb: { width: 64, height: 64, borderRadius: 3 },
  blank: { alignItems: 'center', justifyContent: 'center', backgroundColor: INK.blank },
  texts: { flex: 1 },
});
