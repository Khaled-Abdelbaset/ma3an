import { StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

import { usePings } from '../use-pings';

/** MA3-183 (P3): remind one member who still has habits to do today. Shown in their sheet. */
export function RemindButton({ spaceId, memberId }: { spaceId: string; memberId: string }) {
  const { t } = useTranslation();
  const pings = usePings(spaceId, true);

  return (
    <View style={styles.box}>
      <Button
        title={pings.sent ? t('ping.reminded') : t('ping.remind')}
        variant="outline"
        icon="bell-ring-outline"
        loading={pings.sending === 'habit'}
        disabled={pings.sent}
        onPress={() => void pings.send('habit', memberId)}
        fullWidth
      />
      {pings.error ? (
        <AppText variant="caption" color="error" accessibilityLiveRegion="polite">
          {pings.error}
        </AppText>
      ) : null}
      {pings.usage ? (
        <AppText variant="caption" color="textSecondary">
          {t('ping.count', {
            used: formatNumber(pings.usage.used),
            limit: formatNumber(pings.usage.limit),
          })}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'stretch', alignItems: 'center', gap: Spacing.one },
});
