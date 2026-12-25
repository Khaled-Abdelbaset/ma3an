import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useLocalDay } from '@/features/dates/use-dates';
import { useTranslation } from '@/i18n';

import type { Memory } from '../../types';
import { KIND_ICON } from '../format';
import { onThisDay } from '../logic';
import { INK, Paper } from './paper';

/**
 * "On this day, a year ago": the same day and month in an earlier year. Draws nothing when there
 * is no such memory, so a screen can place it without checking. The tree screen uses it too.
 */
export function OnThisDayCard({
  spaceId,
  memories,
  limit = 1,
}: {
  spaceId: string;
  memories: readonly Memory[];
  /** How many years to show, the nearest first. */
  limit?: number;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const today = useLocalDay();
  const found = onThisDay(memories, today).slice(0, limit);
  if (found.length === 0) return null;

  return (
    <View style={styles.list}>
      {found.map(({ memory, years }) => (
        <Pressable
          key={memory.id}
          accessibilityRole="button"
          accessibilityLabel={`${t('memories.flow.onThisDay', { count: years })}: ${memory.title ?? ''}`}
          onPress={() =>
            router.push(`/spaces/${spaceId}/room-memory?memoryId=${memory.id}` as Href)
          }
        >
          <Paper style={styles.card}>
            {memory.photoUri ? (
              <Image source={{ uri: memory.photoUri }} style={styles.thumb} contentFit="cover" />
            ) : (
              <View style={[styles.thumb, styles.blank]}>
                <Icon name={KIND_ICON[memory.kind]} size={28} color={INK.rose} />
              </View>
            )}
            <View style={styles.texts}>
              <AppText variant="heading" style={{ color: INK.ink }}>
                {t('memories.flow.onThisDay', { count: years })}
              </AppText>
              <AppText numberOfLines={1} style={{ color: INK.soft }}>
                {memory.title}
              </AppText>
            </View>
          </Paper>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.two },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.snug,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.three,
  },
  thumb: { width: 56, height: 56, borderRadius: Radius.lg },
  blank: { alignItems: 'center', justifyContent: 'center', backgroundColor: INK.blank },
  texts: { flex: 1 },
});
