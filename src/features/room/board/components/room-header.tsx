import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { MinTarget, Spacing } from '@/constants/theme';
import { useLocalDay, useSpecialDates } from '@/features/dates/use-dates';
import { StatusCircles } from '@/features/status/components/status-circles';
import { useTranslation } from '@/i18n';

import { daysOfUs } from '../../days-of-us';
import { BOARD } from '../palette';
import { BoardButton } from './board-button';
import { LoveThread } from './love-thread';

const STATUS_COLORS = {
  fill: BOARD.panel,
  line: BOARD.line,
  text: BOARD.text,
  muted: BOARD.muted,
  accent: BOARD.accent,
  halo: BOARD.background,
};

/**
 * The top of the Room home, floating over the board: the two status circles joined by a thread,
 * the Room's name, and how long it has been the two of us.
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
  const days = data ? daysOfUs(data, today) : undefined;

  return (
    <View pointerEvents="box-none">
      <StatusCircles
        compact
        spaceId={statusesOf}
        partnerId={partnerId}
        partnerName={partnerName}
        palette={STATUS_COLORS}
      >
        {partnerId ? <LoveThread /> : null}
      </StatusCircles>
      <View pointerEvents="box-none" style={styles.row}>
        <BoardButton icon="arrow-left" label={t('common.back')} onPress={onBack} />
        <View pointerEvents="box-none" style={styles.middle}>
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
          {days !== undefined ? (
            <Pressable accessibilityRole="button" hitSlop={Spacing.snug} onPress={onDates}>
              <View style={styles.days}>
                <Icon name="heart" size={11} color={BOARD.accent} />
                <AppText variant="caption" numberOfLines={1} style={styles.muted}>
                  {days ?? t('roomHome.addDay')}
                </AppText>
              </View>
            </Pressable>
          ) : null}
        </View>
        {/* As wide as the back button, so the name sits in the middle. */}
        <View pointerEvents="none" style={styles.spacer} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  middle: { flex: 1, alignItems: 'center' },
  name: {
    minHeight: MinTarget,
    maxWidth: '100%',
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
  },
  title: {
    // The phone's own serif: soft, and it needs no font file.
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 19,
    lineHeight: 28,
    color: BOARD.text,
    textAlign: 'center',
  },
  days: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  muted: { color: BOARD.muted },
  spacer: { width: MinTarget },
});
