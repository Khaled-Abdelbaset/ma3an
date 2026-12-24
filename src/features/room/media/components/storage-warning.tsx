import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { Banner } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

import { storageLevel } from '../logic';
import { useStorageUsage } from '../use-storage-usage';

/** X8: from 80 % the chat says so, and a tap opens the storage screen. */
export function StorageWarning({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const { t } = useTranslation();
  const percent = useStorageUsage(spaceId).data?.percent ?? 0;
  const level = storageLevel(percent);
  if (level === 'ok') return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/spaces/${spaceId}/room-storage` as Href)}
      style={styles.box}
    >
      <Banner
        tone={level === 'full' ? 'error' : 'warning'}
        message={t(level === 'full' ? 'media.storage.full' : 'media.storage.warn', {
          percent: formatNumber(Math.min(percent, 100)),
        })}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two },
});
