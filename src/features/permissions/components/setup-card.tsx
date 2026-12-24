import { StyleSheet, View } from 'react-native';

import { AppText, Banner, Button } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/use-translation';

import { useSetupItems } from '../use-setup-items';

/** Settings reminder of what is still off. Renders nothing once everything is on. */
export function SetupCard() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { off, blocked, error, turnOn } = useSetupItems();
  if (!off?.length) return null;

  return (
    <View style={[styles.card, { backgroundColor: theme.coupleSoft }]}>
      <AppText variant="heading" accessibilityRole="header">
        {t('setup.cardTitle')}
      </AppText>
      {off.map((item) => {
        const name = t(`setup.${item}.name`);
        return (
          <View key={item} style={styles.row}>
            <View style={styles.text}>
              <AppText variant="bodyStrong">{name}</AppText>
              {item === 'notifications' && blocked ? (
                <AppText variant="caption" color="textSecondary">
                  {t('setup.blocked')}
                </AppText>
              ) : null}
            </View>
            <Button
              title={t('setup.turnOn')}
              accessibilityLabel={`${t('setup.turnOn')}: ${name}`}
              onPress={() => void turnOn(item)}
            />
          </View>
        );
      })}
      {error ? <Banner tone="error" message={error} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, padding: Spacing.snug, gap: Spacing.snug },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  text: { flex: 1 },
});
