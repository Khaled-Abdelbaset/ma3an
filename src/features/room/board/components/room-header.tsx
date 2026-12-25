import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { FontFamily, MinTarget, Spacing } from '@/constants/theme';
import { useLocalDay, useSpecialDates } from '@/features/dates/use-dates';
import { StatusCircles } from '@/features/status/components/status-circles';
import { useTranslation } from '@/i18n';

import { daysOfUs, timeTogether, togetherName } from '../../days-of-us';
import { BOARD } from '../palette';
import { BoardButton } from './board-button';
import { DaysLanterns } from './days-lanterns';
import { LoveThread, THREAD_HEIGHT } from './love-thread';

const STATUS_COLORS = {
  fill: BOARD.panel,
  line: BOARD.line,
  text: BOARD.text,
  muted: BOARD.muted,
  accent: BOARD.accent,
  halo: BOARD.background,
};

/**
 * The top of the Room home, floating over the board: the two status circles joined by the love
 * string, the Room's name, and how long it has been the two of us.
 */
export function RoomHeader({
  spaceId,
  statusesOf,
  partnerId,
  partnerName,
  title,
  onBack,
  onRename,
  onDates,
}: {
  spaceId: string;
  /** Null until the Room is known. */
  statusesOf: string | null;
  partnerId: string | undefined;
  partnerName: string;
  title: string;
  onBack: () => void;
  onRename: () => void;
  onDates: () => void;
}) {
  const { t } = useTranslation();
  const today = useLocalDay();
  const { data } = useSpecialDates(spaceId);

  return (
    <View pointerEvents="box-none">
      <StatusCircles
        compact
        spaceId={statusesOf}
        partnerId={partnerId}
        partnerName={partnerName}
        palette={STATUS_COLORS}
        style={styles.statuses}
      >
        {partnerId ? <LoveThread /> : null}
      </StatusCircles>
      <View pointerEvents="box-none" style={styles.row}>
        <BoardButton icon="arrow-left" label={t('common.back')} onPress={onBack} />
        <View pointerEvents="box-none" style={[styles.middle, styles.lifted]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${title}. ${t('roomHome.rename')}`}
            onPress={onRename}
            style={styles.name}
          >
            <AppText numberOfLines={1} style={styles.title}>
              {title}
            </AppText>
          </Pressable>
          {data ? (
            <DaysLanterns
              time={timeTogether(data, today)}
              name={togetherName(data)}
              label={daysOfUs(data, today) ?? t('roomHome.addDay')}
              onPress={onDates}
            />
          ) : null}
        </View>
        {/* As wide as the back button, so the name sits in the middle. */}
        <View pointerEvents="none" style={styles.spacer} />
      </View>
    </View>
  );
}

/** A status circle with its two lines; held while they load, so the title never jumps. */
const STATUS_HEIGHT = 62;

const styles = StyleSheet.create({
  statuses: { minHeight: STATUS_HEIGHT },
  // Up into the empty space under the love string, which is shorter than the circles beside it.
  // The sides keep clear of the circles' columns, which reach past the back button.
  lifted: { marginTop: THREAD_HEIGHT - STATUS_HEIGHT, paddingHorizontal: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  middle: { flex: 1, alignItems: 'center' },
  name: {
    minHeight: MinTarget,
    maxWidth: '100%',
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
  },
  title: {
    fontFamily: FontFamily.love,
    fontSize: 18,
    // Its Arabic letters reach far above and below the line.
    lineHeight: 34,
    color: BOARD.text,
    textAlign: 'center',
  },
  spacer: { width: MinTarget },
});
