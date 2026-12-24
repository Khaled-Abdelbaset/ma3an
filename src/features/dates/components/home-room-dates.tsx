import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useMyRoom } from '@/features/room/use-my-room';
import { useTheme } from '@/hooks/use-theme';

import { ICON_NAME, headline } from '../format';
import { homeDates, type DateView } from '../logic';
import { useLocalDay, useSpecialDates } from '../use-dates';
import { DayBanner } from './day-banner';

/**
 * CP2/CP3 on home: the banner of today, the days-together counter and the next date, only for
 * the dates marked "show on home" (home is outside the Room lock). Tapping opens the dates
 * inside the Room, which asks its question. Renders nothing when there is nothing to show.
 */
export function HomeRoomDates() {
  const router = useRouter();
  const today = useLocalDay();
  const { data: room } = useMyRoom();
  const { data, refetch } = useSpecialDates(room?.id ?? null);

  const roomId = room?.id;
  useFocusEffect(
    useCallback(() => {
      if (roomId) void refetch();
    }, [roomId, refetch]),
  );

  if (!room || !data) return null;
  const home = homeDates(data, today);
  const rows = [home.together, home.next].filter((v): v is DateView => v !== null);
  if (home.today.length === 0 && rows.length === 0) return null;
  const open = () => router.push(`/spaces/${room.id}/room-dates` as Href);

  return (
    <View style={styles.group}>
      {home.today.map((view) => (
        <DayBanner key={view.date.id} view={view} onPress={open} />
      ))}
      {rows.length > 0 ? (
        <View style={styles.row}>
          {rows.map((view) => (
            <Tile key={view.date.id} view={view} onPress={open} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Tile({ view, onPress }: { view: DateView; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${view.date.title}. ${headline(view)}`}
      onPress={onPress}
      style={[styles.tile, { backgroundColor: theme.coupleSoft }]}
    >
      <Icon name={ICON_NAME[view.date.icon]} size={24} color="coupleText" />
      <AppText variant="bodyStrong" numberOfLines={2}>
        {headline(view)}
      </AppText>
      <AppText variant="caption" color="textSecondary" numberOfLines={1}>
        {view.date.title}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.two },
  row: { flexDirection: 'row', gap: Spacing.two },
  tile: { flex: 1, borderRadius: Radius.lg, padding: Spacing.snug, gap: Spacing.one },
});
