import { useFocusEffect, useIsFocused, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Pressable, StyleSheet, type View } from 'react-native';

import { AppText, BottomSheet, Button, Icon } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { BOARD } from '@/features/room/board/palette';
import { useBeat } from '@/features/room/board/components/use-beat';
import { useTranslation } from '@/i18n';

import { listDates } from '../logic';
import { duePopup } from '../popup';
import { useLocalDay, useSpecialDates } from '../use-dates';
import { DateList } from './date-list';
import { DayPopup } from './day-popup';

/**
 * V6-11: on a special day, one small pill under the days line of the Room home. It names the day
 * and counts the other dates ahead; a tap opens them all. It floats over the board and takes no
 * room in the header, so nothing below ever moves. The first time on the day, a pop-up
 * celebrates it and shrinks into the pill.
 */
export function TodayDatePill({
  spaceId,
  canAdd,
  held,
}: {
  spaceId: string;
  canAdd: boolean;
  /** Something else covers the Room home: the pop-up waits. */
  held: boolean;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const today = useLocalDay();
  const { data } = useSpecialDates(spaceId);
  const [open, setOpen] = useState(false);
  const heart = useBeat(1.3);
  const userId = useSession().session?.user.id ?? '';
  const focused = useIsFocused();
  const [popup, setPopup] = useState(false);
  const pill = useRef<ComponentRef<typeof View>>(null);
  // Nothing may stay open over another screen, such as one a notification opened.
  useFocusEffect(
    useCallback(
      () => () => {
        setOpen(false);
        setPopup(false);
      },
      [],
    ),
  );

  const list = listDates(data ?? [], today);
  const first = list.today[0];

  // All of today's dates share one pop-up.
  const todays = list.today.map((v) => v.date.id).join(',');
  const waiting = !focused || held || open;
  useEffect(() => {
    if (waiting || !todays || !userId) return;
    let active = true;
    void duePopup(userId, spaceId, today, todays.split(',')).then((remember) => {
      if (!active || !remember) return;
      remember();
      setPopup(true);
    });
    return () => {
      active = false;
    };
  }, [waiting, todays, userId, spaceId, today]);

  if (!first) return null;
  const more = list.today.length - 1 + list.coming.length;

  const go = (query: string) => {
    setOpen(false);
    router.push(`/spaces/${spaceId}/room-date${query}` as Href);
  };

  return (
    <>
      <Pressable
        ref={pill}
        accessibilityRole="button"
        accessibilityLabel={[
          t('ourDates.today'),
          first.date.title,
          more > 0 ? t('ourDates.moreA11y', { count: more }) : null,
        ]
          .filter(Boolean)
          .join('. ')}
        hitSlop={(MinTarget - PILL_HEIGHT) / 2}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
      >
        <Animated.View style={{ transform: [{ scale: heart }] }}>
          <Icon name="heart" size={14} color={BOARD.accent} />
        </Animated.View>
        <AppText variant="label" numberOfLines={1} style={styles.title}>
          {first.date.title}
        </AppText>
        {more > 0 ? (
          <AppText variant="label" style={styles.more}>
            {`· ${t('ourDates.more', { n: more })}`}
          </AppText>
        ) : null}
      </Pressable>
      {popup && !held ? (
        <DayPopup
          view={first}
          more={list.today.length - 1}
          pill={pill}
          onClosed={() => setPopup(false)}
        />
      ) : null}
      <BottomSheet
        visible={open}
        onDismiss={() => setOpen(false)}
        accessibilityLabel={t('dates.title')}
      >
        <AppText variant="title" accessibilityRole="header" style={styles.heading}>
          {t('dates.title')}
        </AppText>
        {canAdd ? (
          <Button title={t('ourDates.new')} icon="plus" fullWidth onPress={() => go('')} />
        ) : null}
        <DateList dates={data ?? []} today={today} onEdit={(id) => go(`?dateId=${id}`)} />
      </BottomSheet>
    </>
  );
}

const PILL_HEIGHT = 32;

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    maxWidth: '100%',
    minHeight: PILL_HEIGHT,
    paddingHorizontal: Spacing.snug,
    backgroundColor: BOARD.panel,
    borderWidth: 1,
    borderColor: BOARD.line,
    borderRadius: Radius.pill,
  },
  pressed: { opacity: 0.7 },
  title: { flexShrink: 1, color: BOARD.text },
  more: { color: BOARD.fresh },
  heading: { textAlign: 'center' },
});
