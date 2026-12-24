import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Banner, Button } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import type { LockState } from '../logic';
import type { AnsweredLock } from '../unlock';
import { LockFlow } from './lock-flow';

type Props = {
  spaceId: string;
  state: LockState;
  onDone: (lock: AnsweredLock) => void;
};

/** My partner said they forgot: I choose a new question and date for the Room. */
export function PartnerReset({ spaceId, state, onDone }: Props) {
  const { t } = useTranslation();
  const [choosing, setChoosing] = useState(false);

  return (
    <View style={styles.wrap}>
      <Banner tone="warning" message={t('roomLock.partnerAsked')} />
      <Button title={t('roomLock.reset')} variant="secondary" onPress={() => setChoosing(true)} />
      {choosing ? (
        <LockFlow
          spaceId={spaceId}
          edit="reset"
          lock={state}
          onClose={() => setChoosing(false)}
          onSaved={(lock) => {
            setChoosing(false);
            onDone(lock);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { gap: Spacing.two } });
