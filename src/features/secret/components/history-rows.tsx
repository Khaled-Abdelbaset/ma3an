import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, Icon } from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

import { Envelope } from './envelope';

/** A `YYYY-MM` month: its name and how many secrets are folded under it. */
export function MonthHeader({
  month,
  count,
  open,
  onPress,
}: {
  month: string;
  count: number;
  open: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const { t, language } = useTranslation();
  const [year, number] = month.split('-').map(Number);
  const name = new Date(year, number - 1, 1).toLocaleDateString(
    language === 'ar' ? 'ar-EG' : 'en-GB',
    { month: 'long', year: 'numeric' },
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('secret.monthA11y', { month: name, count: formatNumber(count) })}
      accessibilityState={{ expanded: open }}
      onPress={onPress}
      style={({ pressed }) => [styles.month, pressed && styles.pressed]}
    >
      <AppText variant="bodyStrong" style={styles.flex}>
        {name}
      </AppText>
      <View style={[styles.count, { backgroundColor: theme.backgroundElement }]}>
        <AppText variant="caption" color="textSecondary">
          {formatNumber(count)}
        </AppText>
      </View>
      <Icon name={open ? 'chevron-up' : 'chevron-down'} size={22} color="textSecondary" />
    </Pressable>
  );
}

/**
 * One secret of the history. Like the chat, mine sits at the end in teal and my partner's at the
 * start in rose, so who sent it shows before a word is read.
 */
export function HistoryCard({
  mine,
  title,
  kind,
  status,
  waiting,
  opened,
  takeBack,
  openAgain,
}: {
  mine: boolean;
  title: string;
  kind: string | null;
  status: string;
  /** Not opened yet: the status stands out. */
  waiting: boolean;
  opened: boolean;
  takeBack?: { label: string; busy: boolean; onPress: () => void };
  /** It has opens left: the whole card opens it. */
  openAgain?: { label: string; onPress: () => void };
}) {
  const theme = useTheme();
  return (
    <Pressable
      disabled={!openAgain}
      accessible={!!openAgain}
      accessibilityRole={openAgain ? 'button' : undefined}
      accessibilityLabel={
        openAgain ? `${title}. ${kind ? `${kind}. ` : ''}${status}. ${openAgain.label}` : undefined
      }
      onPress={openAgain?.onPress}
      style={({ pressed }) => [
        styles.card,
        mine
          ? [styles.mine, { backgroundColor: theme.primarySoft }]
          : [styles.theirs, { backgroundColor: theme.coupleSoft }],
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.row}>
        <Envelope width={44} open={opened} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{title}</AppText>
          {kind ? <AppText variant="caption">{kind}</AppText> : null}
          <AppText
            variant="caption"
            color={waiting ? (mine ? 'primaryText' : 'coupleText') : 'textSecondary'}
          >
            {status}
          </AppText>
          {openAgain ? (
            <AppText variant="label" color="coupleText">
              {openAgain.label}
            </AppText>
          ) : null}
        </View>
      </View>
      {takeBack ? (
        <View style={styles.action}>
          <Button
            title={takeBack.label}
            variant="ghost"
            loading={takeBack.busy}
            onPress={takeBack.onPress}
          />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  month: {
    minHeight: MinTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.one,
  },
  count: {
    minWidth: 28,
    alignItems: 'center',
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.pill,
  },
  pressed: { opacity: 0.7 },
  card: {
    width: '88%',
    paddingHorizontal: Spacing.snug,
    paddingVertical: Spacing.two,
    borderRadius: Radius.xl,
  },
  // `flex-end` mirrors with the language, the same sides as the chat bubbles.
  mine: { alignSelf: 'flex-end', borderBottomEndRadius: Radius.sm },
  theirs: { alignSelf: 'flex-start', borderBottomStartRadius: Radius.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.snug },
  action: { alignItems: 'flex-end' },
});
