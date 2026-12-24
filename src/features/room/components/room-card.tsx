import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Avatar, Button, Icon } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { usePeopleState } from '@/features/checkins/use-people';
import { displayName } from '@/features/checkins/people';
import { useLocalDay, useSpecialDates } from '@/features/dates/use-dates';
import { describeStatus } from '@/features/status/describe';
import { showing } from '@/features/status/logic';
import { useStatuses } from '@/features/status/use-statuses';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';
import { queryKeys } from '@/lib/query/keys';
import { spaceAccent } from '@/lib/space-accent';

import { cardDates, cardLabel, cardMarks } from '../card-lines';
import { useRoomUnread } from '../menu/use-room-unread';
import type { MyRoom } from '../my-room';
import { useMyRoom } from '../use-my-room';

/**
 * MA3-322: the way into the Room, at the top of home: none yet (create or join), waiting for the
 * partner, or paired. Nothing shows until it is known, so it never flashes "no Room".
 */
export function RoomCard() {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const { data: room, refetch } = useMyRoom();
  const accent = spaceAccent('couple', theme);
  const surface = [styles.card, { backgroundColor: accent.soft, borderColor: accent.main }];
  const go = (path: string) => router.push(path as Href);

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  if (room === undefined) return null;
  if (room) return <MyRoomCard room={room} surface={surface} />;

  return (
    <View style={surface}>
      <View style={styles.center}>
        <View style={[styles.badge, { backgroundColor: theme.surface }]}>
          <Icon name="home-heart" size={32} color="coupleText" />
        </View>
        <AppText variant="heading" accessibilityRole="header" style={styles.centered}>
          {t('roomCard.title')}
        </AppText>
        <AppText variant="caption" style={styles.centered}>
          {t('roomCard.noneHint')}
        </AppText>
      </View>
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button title={t('roomCard.create')} onPress={() => go('/room-new')} />
        </View>
        <View style={styles.action}>
          <Button title={t('roomCard.join')} variant="secondary" onPress={() => go('/room-join')} />
        </View>
      </View>
    </View>
  );
}

/** Who is in the Room, by the names I see. */
function useRoomPeople(room: MyRoom) {
  const userId = useSession().session?.user.id ?? '';
  const { names } = usePeopleState(
    [userId, ...(room.partnerId ? [room.partnerId] : [])].filter(Boolean),
    userId,
    room.id,
  );
  return { userId, names };
}

function MyRoomCard({ room, surface }: { room: MyRoom; surface: object[] }) {
  return room.partnerId ? (
    <PairedCard room={room} partnerId={room.partnerId} surface={surface} />
  ) : (
    <WaitingCard room={room} surface={surface} />
  );
}

function WaitingCard({ room, surface }: { room: MyRoom; surface: object[] }) {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const { userId, names } = useRoomPeople(room);
  const go = (path: string) => router.push(path as Href);

  // The Room settings (and leaving) are inside the Room, so it stays reachable while alone.
  return (
    <View style={surface}>
      <View style={styles.center}>
        <View style={styles.faces}>
          <Face name={displayName(userId, names)} uri={names.avatars?.[userId]} />
          <View
            style={[
              styles.face,
              styles.second,
              styles.empty,
              { borderColor: theme.coupleText, backgroundColor: theme.surface },
            ]}
          >
            <Icon name="heart-outline" size={28} color="coupleText" />
          </View>
        </View>
        <AppText variant="heading" accessibilityRole="header" style={styles.centered}>
          {t('roomCard.ready')}
        </AppText>
        <AppText variant="caption" style={styles.centered}>
          {t('roomCard.needsOne')}
        </AppText>
      </View>
      <Button title={t('roomCard.invite')} onPress={() => go(`/spaces/${room.id}/invite`)} />
      <Button
        title={t('roomCard.open')}
        variant="ghost"
        onPress={() => go(`/spaces/${room.id}/room`)}
      />
    </View>
  );
}

/**
 * The two of us: photos, names, our days, the next date, my partner's status and a mark for each
 * kind of new thing. Home is outside the Room lock, so it shows only dates chosen for home, and
 * the marks never say more than the kind.
 */
function PairedCard({
  room,
  partnerId,
  surface,
}: {
  room: MyRoom;
  partnerId: string;
  surface: object[];
}) {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const client = useQueryClient();
  const { userId, names } = useRoomPeople(room);
  const partnerName = displayName(partnerId, names);
  const accent = spaceAccent('couple', theme);

  const today = useLocalDay();
  const { data: saved, isPending: datesPending, refetch: refetchDates } = useSpecialDates(room.id);
  const dates = cardDates(saved ?? [], today);
  const marks = cardMarks(useRoomUnread(room.id));

  const { rows, now } = useStatuses(room.id);
  const active = showing(rows, now).find((row) => row.user_id === partnerId);
  const status = active ? describeStatus(active, t) : null;
  const statusText = status
    ? `${status.emoji} ${t('roomCard.theirStatus', { name: partnerName, status: status.label })}`
    : null;

  // Home has no live updates for statuses and dates, so ask again each time it comes to the front.
  useFocusEffect(
    useCallback(() => {
      void client.invalidateQueries({ queryKey: queryKeys.statuses(userId, room.id) });
      void refetchDates();
    }, [client, userId, room.id, refetchDates]),
  );

  const title = t('roomCard.paired', { name: partnerName });
  const festive = dates.celebrations.length > 0;
  const noDates = !datesPending && !festive && !dates.days && !dates.next;
  return (
    <Pressable
      onPress={() => router.push(`/spaces/${room.id}/room` as Href)}
      accessibilityRole="button"
      accessibilityLabel={cardLabel({ title, dates, status: statusText, marks })}
      style={({ pressed }) => [
        ...surface,
        styles.center,
        festive && styles.festive,
        pressed && styles.pressed,
      ]}
    >
      {festive ? <FloatingHearts /> : null}
      <View style={styles.faces}>
        <Face name={displayName(userId, names)} uri={names.avatars?.[userId]} />
        <Face name={partnerName} uri={names.avatars?.[partnerId]} second />
      </View>
      {festive ? (
        // Today's own icon, held between the two photos.
        <View style={[styles.keepsake, { backgroundColor: accent.main, borderColor: accent.soft }]}>
          <Icon name={dates.celebrations[0].icon} size={18} color="surface" />
        </View>
      ) : null}
      <AppText variant="heading" numberOfLines={2} style={styles.centered}>
        {title}
      </AppText>
      {dates.celebrations.map((day) => (
        <View key={day.id} style={styles.center}>
          <AppText variant="bodyStrong" numberOfLines={2} style={styles.centered}>
            {day.title}
          </AppText>
          <AppText variant="label" color="coupleText" style={styles.centered}>
            {day.line}
          </AppText>
        </View>
      ))}
      {dates.days ? (
        <View style={styles.center}>
          <View style={styles.days}>
            <Icon name="heart" size={14} color={accent.main} />
            <AppText variant="bodyStrong" color="coupleText" style={styles.daysText}>
              {dates.days}
            </AppText>
          </View>
          {dates.daysTitle ? (
            <AppText variant="caption" numberOfLines={2} style={styles.centered}>
              {dates.daysTitle}
            </AppText>
          ) : null}
        </View>
      ) : null}
      {dates.next ? (
        <AppText variant="caption" color="textSecondary" numberOfLines={2} style={styles.centered}>
          {dates.next}
        </AppText>
      ) : null}
      {noDates ? (
        <AppText variant="caption" style={styles.centered}>
          {t('roomCard.ourPlace')}
        </AppText>
      ) : null}
      {statusText || marks.length > 0 ? (
        <View style={styles.footer}>
          {statusText ? (
            <View style={[styles.chip, { backgroundColor: theme.surface }]}>
              <AppText
                variant="caption"
                color="coupleText"
                numberOfLines={3}
                style={styles.centered}
              >
                {statusText}
              </AppText>
            </View>
          ) : null}
          {marks.length > 0 ? (
            <View style={styles.marks}>
              {marks.map((mark) => (
                <View key={mark.kind} style={[styles.mark, { backgroundColor: accent.main }]}>
                  <Icon name={mark.icon} size={18} color="surface" />
                  {/* The chat bubble gets its heart, as on the Room home. */}
                  {mark.kind === 'chat' ? (
                    <View style={styles.inside}>
                      <Icon name="heart" size={7} color="surface" />
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

function Face({
  name,
  uri,
  second = false,
}: {
  name: string;
  uri: string | null | undefined;
  second?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.face, second && styles.second, { borderColor: theme.coupleSoft }]}>
      <Avatar name={name} uri={uri} size={56} />
    </View>
  );
}

/** A few still hearts beside the photos on a special day, clear of the words. */
function FloatingHearts() {
  return (
    <View pointerEvents="none" style={styles.hearts}>
      {HEARTS.map(({ size, ...place }, index) => (
        <View key={index} style={[styles.heart, place]}>
          <Icon name="heart" size={size} color="couple" />
        </View>
      ))}
    </View>
  );
}

const HEARTS = [
  { size: 18, top: 18, start: 24, opacity: 0.5 },
  { size: 11, top: 46, start: 50, opacity: 0.35 },
  { size: 13, top: 14, end: 48, opacity: 0.35 },
  { size: 20, top: 40, end: 22, opacity: 0.5 },
] as const;

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.xl,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.snug,
  },
  center: { alignItems: 'center', gap: Spacing.one },
  centered: { textAlign: 'center' },
  pressed: { opacity: 0.85 },
  faces: { flexDirection: 'row', marginBottom: Spacing.one },
  face: { borderWidth: 3, borderRadius: 31 },
  second: { marginStart: -Spacing.three },
  empty: {
    width: 62,
    height: 62,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    maxWidth: '100%',
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.snug,
    paddingVertical: Spacing.one,
  },
  festive: { borderWidth: 2 },
  hearts: { ...StyleSheet.absoluteFill },
  heart: { position: 'absolute' },
  keepsake: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 3,
    marginTop: -Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
  },
  days: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, maxWidth: '100%' },
  daysText: { flexShrink: 1, textAlign: 'center' },
  footer: {
    maxWidth: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  marks: { flexDirection: 'row', gap: Spacing.one },
  mark: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inside: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: Spacing.two },
  action: { flex: 1 },
});
