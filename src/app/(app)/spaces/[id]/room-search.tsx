import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, EmptyState, ScreenHeader, TextField } from '@/components/ui';
import { MaxContentWidth, MinTarget, Spacing } from '@/constants/theme';
import { dayLabel } from '@/features/room/day-label';
import { ContextView } from '@/features/room/search/components/context-view';
import { SEARCH_MAX } from '@/features/room/search/logic';
import { useSearch } from '@/features/room/search/use-search';
import { StickerSpace } from '@/features/room/stickers/space-context';
import type { Message } from '@/features/room/types';
import { ChatTint } from '@/features/room/theme/chat-tint';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatClockTime, toLocalDateString } from '@/lib/date';

/** MA3-11 (SM7): find something we said, then read it where it was said. Behind the date lock. */
export default function RoomSearchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ChatTint spaceId={id}>
      <Search id={id} />
    </ChatTint>
  );
}

function Search({ id }: { id: string }) {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { userId, partnerName } = useCoupleRoom(id);
  const [typed, setTyped] = useState('');
  const [open, setOpen] = useState<Message | null>(null);
  const search = useSearch(id, typed);

  // Back from a result returns to the results, not out of the search.
  useFocusEffect(
    useCallback(() => {
      if (!open) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        setOpen(null);
        return true;
      });
      return () => sub.remove();
    }, [open]),
  );

  const renderItem = ({ item }: { item: Message }) => {
    const who = item.sender_id === userId ? t('search.you') : partnerName;
    const when = `${dayLabel(toLocalDateString(new Date(item.created_at)))} · ${formatClockTime(item.created_at)}`;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${who}, ${when}: ${item.body}`}
        accessibilityHint={t('search.openHint')}
        onPress={() => setOpen(item)}
        style={({ pressed }) => [styles.result, pressed && styles.pressed]}
      >
        <AppText variant="caption" color="textSecondary">{`${who} · ${when}`}</AppText>
        <AppText numberOfLines={3}>{item.body}</AppText>
      </Pressable>
    );
  };

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: theme.background,
          paddingTop: insets.top + Spacing.two,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <View style={styles.top}>
        <ScreenHeader
          title={open ? t('search.context') : t('search.title')}
          onBack={() => (open ? setOpen(null) : router.back())}
        />
        {open ? null : (
          <TextField
            label={t('search.label')}
            placeholder={t('search.placeholder')}
            value={typed}
            onChangeText={setTyped}
            maxLength={SEARCH_MAX}
            autoFocus
            returnKeyType="search"
          />
        )}
      </View>
      {open ? (
        <StickerSpace.Provider value={id}>
          <View style={styles.body}>
            <ContextView
              key={open.id}
              spaceId={id}
              userId={userId ?? ''}
              partnerName={partnerName}
              target={open}
            />
          </View>
        </StickerSpace.Provider>
      ) : (
        <FlatList
          style={styles.body}
          contentContainerStyle={styles.list}
          data={search.results}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onEndReached={search.loadMore}
          onEndReachedThreshold={0.4}
          ListEmptyComponent={
            search.searching ? (
              <ActivityIndicator color={theme.primary} accessibilityLabel={t('search.searching')} />
            ) : search.error ? (
              <EmptyState
                icon="cloud-off-outline"
                title={t('search.failed')}
                actionLabel={t('common.retry')}
                onAction={search.retry}
              />
            ) : search.term ? (
              <EmptyState icon="magnify" title={t('search.none')} message={t('search.noneHint')} />
            ) : (
              <EmptyState
                icon="magnify"
                title={t('search.start')}
                message={t('search.startHint')}
              />
            )
          }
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
    gap: Spacing.two,
  },
  body: { flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  list: { padding: Spacing.three, gap: Spacing.two },
  result: {
    minHeight: MinTarget,
    paddingVertical: Spacing.two,
    gap: Spacing.half,
  },
  pressed: { opacity: 0.6 },
});
