import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Banner, Button, Dialog } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import { resetPartnerLock } from '../api';

/** My partner said they forgot: I can remove the lock for them. */
export function PartnerReset({ spaceId, onDone }: { spaceId: string; onDone: () => void }) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function reset() {
    setBusy(true);
    setError(null);
    const result = await resetPartnerLock(spaceId);
    setBusy(false);
    setAsking(false);
    if (result.error !== null) setError(result.error);
    onDone();
  }

  return (
    <View style={styles.wrap}>
      <Banner tone="warning" message={t('roomLock.partnerAsked')} />
      {error ? <Banner tone="error" message={error} /> : null}
      <Button title={t('roomLock.reset')} variant="secondary" onPress={() => setAsking(true)} />
      <Dialog
        visible={asking}
        title={t('roomLock.resetTitle')}
        message={t('roomLock.resetMessage')}
        onDismiss={() => setAsking(false)}
        actions={[
          { label: t('roomLock.reset'), variant: 'danger', loading: busy, onPress: reset },
          { label: t('common.cancel'), variant: 'ghost', onPress: () => setAsking(false) },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { gap: Spacing.two } });
