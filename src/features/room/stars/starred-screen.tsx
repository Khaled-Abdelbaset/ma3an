import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  EmptyState,
  IconButton,
  OfflineBanner,
  ScreenHeader,
} from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatClockTime, toLocalDateString } from '@/lib/date';

import { dayLabel } from '../day-label';
import { useQuoteText } from '../reply/components/quote-preview';
import { quoteOf } from '../reply/logic';
import { setPendingJump } from '../reply/pending-jump';
import type { Message } from '../types';
import { useCoupleRoom } from '../use-couple-room';
import { useStars } from './use-stars';

function StarRow({
  message,
  author,
  onOpen,
  onRemove,
}: {
  message: Message;
  author: string;
  onOpen: () => void;
  onRemove: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const text = useQuoteText(quoteOf(message));
  const day = dayLabel(toLocalDateString(new Date(message.created_at)));
  return (
    <View style={[styles.row, { backgroundColor: theme.surface }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('reply.jumpHint')}
        onPress={onOpen}
        style={styles.words}
      >
        <AppText variant="caption" color="textSecondary">
          {`${author} · ${day} · ${formatClockTime(message.created_at)}`}
        </AppText>
        <AppText numberOfLines={4}>{text}</AppText>
      </Pressable>
      <IconButton icon="star" size={22} accessibilityLabel={t('stars.remove')} onPress={onRemove} />
    </View>
  );
}

/** MA3-322: the messages I starred, latest star first. A tap goes back to it in the chat. */
export function StarredScreen({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { userId, partnerName } = useCoupleRoom(spaceId);
  const { stars, loading, error, reload, setStar } = useStars(spaceId);
  const [failed, setFailed] = useState<string | null>(null);

  function open(message: Message) {
    setPendingJump(spaceId, message);
    router.dismissTo(`/spaces/${spaceId}/room-chat` as Href);
  }

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: theme.background, paddingTop: insets.top + Spacing.two },
      ]}
    >
      <View style={styles.top}>
        <ScreenHeader title={t('stars.title')} onBack={() => router.back()} />
        <AppText variant="caption" color="textSecondary">
          {t('stars.private')}
        </AppText>
        <OfflineBanner />
        {failed ? <Banner tone="error" message={failed} /> : null}
      </View>
      {loading ? (
        <ActivityIndicator color={theme.primary} accessibilityLabel={t('room.loading')} />
      ) : error && stars.length === 0 ? (
        <EmptyState
          icon="cloud-off-outline"
          title={t('stars.loadFailed')}
          actionLabel={t('common.retry')}
          onAction={reload}
        />
      ) : (
        <FlatList
          style={styles.body}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + Spacing.three }]}
          data={stars}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={
            <EmptyState
              icon="star-outline"
              title={t('stars.emptyTitle')}
              message={t('stars.emptyMessage')}
            />
          }
          renderItem={({ item }) => (
            <StarRow
              message={item}
              author={item.sender_id === userId ? t('reply.you') : partnerName}
              onOpen={() => open(item)}
              onRemove={() => void setStar(item, false).then(setFailed)}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    gap: Spacing.one,
  },
  body: { flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  list: { padding: Spacing.three, gap: Spacing.two },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.snug,
    borderRadius: Radius.xl,
  },
  words: { flex: 1, gap: Spacing.half },
});
