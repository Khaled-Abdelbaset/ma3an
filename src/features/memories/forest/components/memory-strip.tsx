import { Image } from 'expo-image';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import { KIND_ICON, clockText } from '../../flows/format';
import { INK } from '../../flows/components/paper';
import type { Memory } from '../../types';

/** Every memory of the month in a row: the sure way to reach one, and for screen readers. */
export function MemoryStrip({
  memories,
  onOpen,
}: {
  memories: readonly Memory[];
  onOpen: (memory: Memory) => void;
}) {
  const { t, formatNumber } = useTranslation();
  return (
    <FlatList
      horizontal
      data={memories}
      keyExtractor={(m) => m.id}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      renderItem={({ item }) => {
        const day = formatNumber(Number(item.day.slice(8)));
        const title = item.title ?? t('memories.flow.timeline.sealedLetter');
        const when = item.time ? `${day} · ${clockText(item.time)}` : day;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${title}, ${when}`}
            onPress={() => onOpen(item)}
            style={styles.card}
          >
            {item.photoUri && item.kind !== 'letter' ? (
              <Image source={{ uri: item.photoUri }} style={styles.thumb} contentFit="cover" />
            ) : (
              <View style={[styles.thumb, styles.blank]}>
                <Icon
                  name={item.locked ? 'email-seal-outline' : KIND_ICON[item.kind]}
                  size={24}
                  color={INK.rose}
                />
              </View>
            )}
            <AppText variant="caption" numberOfLines={1} style={{ color: INK.ink }}>
              {title}
            </AppText>
            <AppText variant="caption" numberOfLines={1} style={{ color: INK.soft }}>
              {when}
            </AppText>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  row: { gap: Spacing.two, paddingHorizontal: Spacing.three },
  card: {
    width: 96,
    padding: Spacing.one,
    borderRadius: Radius.sm,
    backgroundColor: '#f8efe4',
    alignItems: 'center',
  },
  thumb: { width: 84, height: 64, borderRadius: 3 },
  blank: { alignItems: 'center', justifyContent: 'center', backgroundColor: INK.blank },
});
