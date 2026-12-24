import { Linking, StyleSheet, View } from 'react-native';

import { AppText, Banner, Button, Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import { clockText } from '../clock-text';

/** The growing microphone, the time so far and the most it can be. */
export function RecordingNow({
  level,
  elapsedMs,
  limit,
}: {
  level: number;
  elapsedMs: number;
  limit: string;
}) {
  return (
    <View style={styles.live} accessibilityLiveRegion="polite">
      <Icon name="microphone" size={40 + level / 5} color="couple" />
      <AppText variant="title">{clockText(elapsedMs)}</AppText>
      <AppText variant="caption" color="textSecondary">
        {limit}
      </AppText>
    </View>
  );
}

/** The microphone was refused: why it is needed, and the way to allow it. */
export function MicrophoneOff() {
  const { t } = useTranslation();
  return (
    <>
      <Banner tone="warning" message={t('media.voice.denied')} />
      <Button
        title={t('media.voice.openSettings')}
        variant="secondary"
        onPress={() => void Linking.openSettings()}
      />
    </>
  );
}

const styles = StyleSheet.create({
  live: { alignItems: 'center', gap: Spacing.two, minHeight: 96, justifyContent: 'center' },
});
