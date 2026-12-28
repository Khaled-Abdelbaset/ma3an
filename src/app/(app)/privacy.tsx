import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  Dialog,
  FormSection,
  Icon,
  ListRow,
  Skeleton,
  SwitchRow,
  WarmScreen,
  WarmTitle,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { asksBeforeChange, CONSENT_FLAGS } from '@/features/privacy/consents';
import { useConsents } from '@/features/privacy/use-consents';
import type { MessageKey } from '@/i18n/core';
import { useTranslation } from '@/i18n/use-translation';

const DATA_ITEMS = ['account', 'habits', 'nicknames', 'push', 'room', 'backup', 'never'] as const;

/**
 * X9: what the app keeps about me in plain words, the switches for what others may see (stored on
 * the server, each change logged), how to ask for deletion and the full privacy policy.
 */
// "Mood in notifications" is gone: no Room push says the mood (MA3-322). The column stays for
// installed apps.
const SHOWN_FLAGS = CONSENT_FLAGS.filter((flag) => flag !== 'push_previews');

export default function PrivacyScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { consents, loaded, error, reload, change } = useConsents();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [receiptsOpen, setReceiptsOpen] = useState(false);

  return (
    <WarmScreen>
      <SafeAreaView style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content}>
          <WarmTitle title={t('privacy.title')} onBack={() => router.back()} />

          {error ? (
            <>
              <Banner tone="error" message={error} />
              <Button
                title={t('common.retry')}
                icon="refresh"
                variant="secondary"
                onPress={reload}
              />
            </>
          ) : null}

          <FormSection title={t('privacy.data.title')}>
            {DATA_ITEMS.map((item) => (
              <View key={item} style={styles.item}>
                <AppText variant="bodyStrong">{t(`privacy.data.${item}` as MessageKey)}</AppText>
                <AppText variant="caption" color="textSecondary">
                  {t(`privacy.data.${item}Body` as MessageKey)}
                </AppText>
              </View>
            ))}
          </FormSection>

          <FormSection title={t('privacy.consent.title')} description={t('privacy.consent.hint')}>
            {!loaded ? (
              <Skeleton height={160} radius={12} />
            ) : (
              SHOWN_FLAGS.map((flag) => (
                <SwitchRow
                  key={flag}
                  title={t(`privacy.flag.${flag}` as MessageKey)}
                  subtitle={t(`privacy.flag.${flag}.hint` as MessageKey)}
                  value={consents[flag]}
                  onValueChange={(value) => {
                    if (asksBeforeChange(flag, value)) setReceiptsOpen(true);
                    else void change(flag, value);
                  }}
                />
              ))
            )}
          </FormSection>

          <ListRow
            title={t('privacy.policy.row')}
            subtitle={t('privacy.policy.rowHint')}
            height={64}
            leading={<Icon name="file-document-outline" color="primary" />}
            trailing={<Icon name="chevron-right" color="textSecondary" />}
            onPress={() => router.push('/privacy-policy' as Href)}
          />

          <FormSection
            title={t('privacy.delete.title')}
            description={t('privacy.delete.hint')}
            tone="danger"
          >
            <Button
              title={t('privacy.delete.button')}
              variant="dangerText"
              onPress={() => setDeleteOpen(true)}
            />
          </FormSection>
        </ScrollView>

        {/* The switch stays on until "turn it off" is tapped. */}
        <Dialog
          visible={receiptsOpen}
          title={t('privacy.receiptsOff.title')}
          message={t('privacy.receiptsOff.message')}
          onDismiss={() => setReceiptsOpen(false)}
          actions={[
            {
              label: t('privacy.receiptsOff.keep'),
              variant: 'primary',
              onPress: () => setReceiptsOpen(false),
            },
            {
              label: t('privacy.receiptsOff.turnOff'),
              variant: 'secondary',
              onPress: () => {
                setReceiptsOpen(false);
                void change('read_receipts', false);
              },
            },
          ]}
        />

        {/* Deleting inside the app is story MA3-150; until it ships, this only explains how to ask. */}
        <Dialog
          visible={deleteOpen}
          title={t('privacy.delete.dialogTitle')}
          message={t('privacy.delete.dialogMessage')}
          onDismiss={() => setDeleteOpen(false)}
          actions={[
            {
              label: t('privacy.delete.readPolicy'),
              variant: 'primary',
              onPress: () => {
                setDeleteOpen(false);
                router.push('/privacy-policy' as Href);
              },
            },
            { label: t('common.close'), variant: 'secondary', onPress: () => setDeleteOpen(false) },
          ]}
        />
      </SafeAreaView>
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.five },
  item: { gap: 2 },
});
