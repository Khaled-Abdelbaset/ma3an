import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AppText, Avatar, Button, Icon, type IconName } from '@/components/ui';
import { initials } from '@/components/ui/avatar';
import { FontFamily, Radius, Spacing } from '@/constants/theme';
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
import { useBeat } from '../board/components/use-beat';
import { useRoomUnread } from '../menu/use-room-unread';
import { roomTitle, type MyRoom } from '../my-room';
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
  const surface = [styles.card, { backgroundColor: accent.soft }];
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
          <LoveString waiting />
          <View style={[styles.face, { backgroundColor: theme.surface }]}>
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
 * The two of us: photos on one string, the Room's name, our days, the next date, my partner's
 * status and a pill for each kind of new thing. Home is outside the Room lock, so it shows only dates chosen for home, and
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

  const title = roomTitle(room.name, displayName(userId, names), partnerName);
  const festive = dates.celebrations.length > 0;
  const noDates = !datesPending && !festive && !dates.days && !dates.next;
  return (
    <Pressable
      onPress={() => router.push(`/spaces/${room.id}/room` as Href)}
      accessibilityRole="button"
      accessibilityLabel={cardLabel({ title, dates, status: statusText, marks })}
      style={({ pressed }) => [...surface, styles.center, pressed && styles.pressed]}
    >
      {festive ? <FloatingHearts /> : null}
      <View style={styles.faces}>
        <Face name={displayName(userId, names)} uri={names.avatars?.[userId]} />
        {/* On a special day the string carries that day's own icon. */}
        <LoveString keepsake={dates.celebrations[0]?.icon} />
        <Face name={partnerName} uri={names.avatars?.[partnerId]} />
      </View>
      <AppText numberOfLines={2} style={[styles.centered, styles.roomName]}>
        {title}
      </AppText>
      {dates.celebrations.map((day, index) => (
        <View key={day.id} style={styles.center}>
          {/* The first one's icon is already on the string above. */}
          <DateName icon={index > 0 ? day.icon : null}>
            <AppText numberOfLines={2} style={[styles.centered, styles.dateText]}>
              {day.title}
            </AppText>
          </DateName>
          <AppText variant="label" color="coupleText" style={styles.centered}>
            {day.line}
          </AppText>
        </View>
      ))}
      {dates.days ? (
        <View style={styles.center}>
          <AppText color="coupleText" style={styles.centered}>
            {dates.days}
          </AppText>
          {dates.daysTitle ? (
            <DateName icon={dates.daysIcon}>
              <AppText
                variant="caption"
                numberOfLines={2}
                style={[styles.centered, styles.dateText]}
              >
                {dates.daysTitle}
              </AppText>
            </DateName>
          ) : null}
        </View>
      ) : null}
      {dates.next ? (
        <View style={styles.center}>
          <DateName icon={dates.nextIcon}>
            <AppText variant="label" numberOfLines={2} style={[styles.centered, styles.dateText]}>
              {dates.next}
            </AppText>
          </DateName>
          <AppText variant="caption" color="textSecondary" style={styles.centered}>
            {dates.nextWhen}
          </AppText>
        </View>
      ) : null}
      {noDates ? (
        <AppText variant="caption" style={styles.centered}>
          {t('roomCard.ourPlace')}
        </AppText>
      ) : null}
      {statusText || marks.length > 0 ? (
        <View style={styles.footer}>
          {statusText ? (
            <View style={[styles.pill, { backgroundColor: theme.surface }]}>
              <AppText
                variant="caption"
                color="coupleText"
                numberOfLines={3}
                style={[styles.centered, styles.pillText]}
              >
                {statusText}
              </AppText>
            </View>
          ) : null}
          {marks.map((mark) => (
            <View key={mark.kind} style={[styles.pill, { backgroundColor: theme.surface }]}>
              <View>
                <Icon name={mark.icon} size={18} color={accent.main} />
                {/* The chat bubble gets its heart, as on the Room home. */}
                {mark.kind === 'chat' ? (
                  <View style={styles.inside}>
                    <Icon name="heart" size={7} color={accent.main} />
                  </View>
                ) : null}
              </View>
              <AppText variant="caption" color="coupleText" style={styles.pillText}>
                {mark.short}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

/** The words about one date, with the icon chosen for it beside them. */
function DateName({
  icon,
  color = 'coupleText',
  children,
}: {
  icon: IconName | null;
  color?: 'coupleText' | 'textSecondary';
  children: ReactNode;
}) {
  return (
    <View style={styles.dateName}>
      {icon ? <Icon name={icon} size={16} color={color} /> : null}
      {children}
    </View>
  );
}

/** A round picture in a soft ring; without a photo, the initials in the card's own colours. */
function Face({ name, uri }: { name: string; uri: string | null | undefined }) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={name}
      style={[styles.face, { backgroundColor: theme.surface }]}
    >
      {uri ? (
        <Avatar name={name} uri={uri} size={58} />
      ) : (
        <AppText variant="heading" color="coupleText" maxFontSizeMultiplier={1}>
          {initials(name)}
        </AppText>
      )}
    </View>
  );
}

const STRING = { width: 96, height: 64, sag: 45 };
/** From one picture to the other, hanging by its own weight; its low point is at `sag`. */
const CURVE = `M 0 24 C 20 52 ${STRING.width - 20} 52 ${STRING.width} 24`;

/**
 * The curved string between the two pictures, with a beating heart at its low point (still when
 * the phone asks for less motion). It is symmetric, so it needs no mirroring in Arabic.
 */
function LoveString({ waiting = false, keepsake }: { waiting?: boolean; keepsake?: IconName }) {
  const theme = useTheme();
  const beat = useBeat();
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.string}
    >
      <Svg width={STRING.width} height={STRING.height}>
        <Path
          d={CURVE}
          fill="none"
          stroke={theme.couple}
          strokeWidth={2}
          strokeLinecap="round"
          strokeDasharray={waiting ? [2, 7] : undefined}
        />
      </Svg>
      <View style={styles.knot}>
        <Animated.View
          style={[
            styles.knotHeart,
            // The outline heart is hollow, so it needs the card behind it to hide the string.
            waiting && { backgroundColor: theme.coupleSoft },
            keepsake && { backgroundColor: theme.couple },
            { transform: [{ scale: beat }] },
          ]}
        >
          <Icon
            name={keepsake ?? (waiting ? 'heart-outline' : 'heart')}
            size={keepsake ? 16 : 18}
            color={keepsake ? 'surface' : 'couple'}
          />
        </Animated.View>
      </View>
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
  // No border and very round: a soft cushion of blush, not a box.
  card: {
    borderRadius: 40,
    paddingVertical: Spacing.four,
    paddingHorizontal: Spacing.three,
    gap: Spacing.snug,
  },
  center: { alignItems: 'center', gap: Spacing.one },
  centered: { textAlign: 'center' },
  dateName: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
    gap: Spacing.one,
  },
  // A long name wraps beside its icon instead of pushing it off the card.
  dateText: { flexShrink: 1 },
  pressed: { opacity: 0.85 },
  faces: { flexDirection: 'row', justifyContent: 'center' },
  face: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  string: { width: STRING.width, height: STRING.height, marginHorizontal: -Spacing.half },
  knot: {
    position: 'absolute',
    top: STRING.sag - 14,
    start: 0,
    end: 0,
    alignItems: 'center',
  },
  knotHeart: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roomName: {
    fontFamily: FontFamily.love,
    fontSize: 19,
    // Its Arabic letters reach far above and below the line.
    lineHeight: 36,
  },
  badge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hearts: { ...StyleSheet.absoluteFill },
  heart: { position: 'absolute' },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  pill: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.snug,
    paddingVertical: Spacing.one,
  },
  pillText: { flexShrink: 1 },
  inside: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: Spacing.two },
  action: { flex: 1 },
});
