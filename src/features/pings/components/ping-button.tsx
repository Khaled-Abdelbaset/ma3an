import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Banner,
  BottomSheet,
  Icon,
  IconButton,
  ListRow,
  type IconName,
} from '@/components/ui';
import { Sizes, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

import { PARTNER_PINGS, type PartnerPing } from '../logic';
import { usePings } from '../use-pings';

const ICONS: Record<PartnerPing, IconName> = {
  thinking: 'heart',
  nudge_soft: 'hand-wave-outline',
  nudge_long: 'vibrate',
};

/**
 * MA3-183: the heart in the chat header, and the Nudge button under the board. Opens a sheet with "thinking of you" and the two
 * nudges, and how many pings I sent today.
 */
export function PingButton({
  spaceId,
  partnerName,
  renderTrigger,
}: {
  spaceId: string;
  partnerName: string;
  /** A button of the caller's own instead of the heart. */
  renderTrigger?: (open: () => void) => ReactNode;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const pings = usePings(spaceId, open);

  const show = () => {
    pings.reset();
    setOpen(true);
  };

  return (
    <>
      {renderTrigger ? (
        renderTrigger(show)
      ) : (
        <IconButton
          icon="heart-outline"
          size={24}
          accessibilityLabel={t('ping.open')}
          onPress={show}
        />
      )}
      <BottomSheet
        visible={open}
        onDismiss={() => setOpen(false)}
        accessibilityLabel={t('ping.open')}
      >
        <AppText variant="heading" accessibilityRole="header">
          {t('ping.title', { name: partnerName })}
        </AppText>
        {pings.error ? <Banner tone="error" message={pings.error} /> : null}
        {PARTNER_PINGS.map((kind) => (
          <ListRow
            key={kind}
            height={Sizes.habitRow}
            title={t(`ping.${kind}`)}
            subtitle={t(`ping.${kind}.hint`)}
            accessibilityLabel={`${t(`ping.${kind}`)}. ${t(`ping.${kind}.hint`)}`}
            onPress={() => void pings.send(kind)}
            leading={<Icon name={ICONS[kind]} size={22} color="couple" />}
          />
        ))}
        <View style={styles.foot}>
          {pings.sent ? (
            <AppText variant="label" color="primary" accessibilityLiveRegion="polite">
              {t('ping.sent')}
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
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  foot: { alignItems: 'center', gap: Spacing.one },
});
