import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Banner, Button, Dialog } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

import { useDeviceKey, usePartnerKey, useSafetyCode, useStartFresh } from '../use-keys';

const localDigits = (group: string) =>
  Array.from(group, (digit) => formatNumber(Number(digit))).join('');

/** Room settings: the 30 digits both phones must agree on, or why there are none yet. */
export function SafetyCode({ partnerId }: { partnerId: string }) {
  const { t } = useTranslation();
  const mine = useDeviceKey();
  const partner = usePartnerKey(partnerId);
  const fresh = useStartFresh();
  const [asking, setAsking] = useState(false);
  const code = useSafetyCode(
    mine.data?.state === 'ready' ? mine.data.publicKey : undefined,
    partner.data?.publicKey,
  );

  const state = mine.data?.state;
  if (state === 'unsupported') return null;

  const unavailable = state === 'unavailable' || partner.isError || code.isError;
  const note =
    state === 'replaced'
      ? t('keys.replaced')
      : state === 'needsChoice'
        ? t('keys.choiceNeeded')
        : unavailable
          ? t('keys.unavailable')
          : partner.data === null
            ? t('keys.waitingPartner')
            : null;

  return (
    <View style={styles.section}>
      <AppText variant="heading" accessibilityRole="header">
        {t('keys.safetyTitle')}
      </AppText>
      {note ? (
        <AppText color="textSecondary">{note}</AppText>
      ) : code.data ? (
        <>
          <View
            accessible
            accessibilityLabel={t('keys.safetyA11y', { code: code.data.join(' ') })}
            // The same order on both phones, whatever their language.
            style={styles.code}
          >
            {code.data.map((group, index) => (
              <AppText key={index} variant="title" style={styles.group}>
                {localDigits(group)}
              </AppText>
            ))}
          </View>
          <AppText variant="caption" color="textSecondary">
            {t('keys.safetyHint')}
          </AppText>
        </>
      ) : null}
      {unavailable ? (
        <Button
          title={t('common.retry')}
          variant="ghost"
          onPress={() => {
            void mine.refetch();
            void partner.refetch();
          }}
        />
      ) : null}
      {state === 'needsChoice' ? (
        <Button title={t('keys.startFresh')} variant="ghost" onPress={() => setAsking(true)} />
      ) : null}
      {asking ? (
        <Dialog
          visible
          title={t('keys.newPhoneTitle')}
          message={t('keys.newPhoneBody')}
          actions={[
            {
              label: t('keys.startFresh'),
              loading: fresh.isPending,
              onPress: () =>
                fresh.mutate(undefined, {
                  onSuccess: (result) => {
                    if (result.state === 'ready') setAsking(false);
                  },
                }),
            },
            { label: t('keys.later'), variant: 'ghost', onPress: () => setAsking(false) },
          ]}
          onDismiss={() => setAsking(false)}
        >
          {fresh.data && fresh.data.state !== 'ready' ? (
            <Banner tone="error" message={t('keys.startFailed')} />
          ) : null}
        </Dialog>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
  code: {
    direction: 'ltr',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: Spacing.three,
  },
  group: { width: '28%', textAlign: 'center' },
});
