import { useMemo, useRef } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from 'react-native';

import { AppText, EmptyState } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { MessageBubble } from '../../components/message-bubble';
import { dayLabel } from '../../day-label';
import { buildThread } from '../../logic';
import type { Message } from '../../types';
import { useAround } from '../use-search';

/** Room for what came just before the result, above it on the screen. */
const LEAD = 160;
const nothing = () => {};

/** A found message where it was said, marked, with what surrounded it. Read only. */
export function ContextView({
  spaceId,
  userId,
  partnerName,
  target,
}: {
  spaceId: string;
  userId: string;
  partnerName: string;
  target: Message;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const around = useAround(spaceId, target);
  const scroll = useRef<ScrollViewInstance>(null);
  const placed = useRef(false);
  // Oldest first here: the list is short and opens at the result, not at the end.
  const thread = useMemo(
    () => buildThread(around.messages ?? [], [], userId, undefined).reverse(),
    [around.messages, userId],
  );

  if (!around.messages) {
    return around.error ? (
      <EmptyState
        icon="cloud-off-outline"
        title={t('search.failed')}
        actionLabel={t('common.retry')}
        onAction={around.retry}
      />
    ) : (
      <ActivityIndicator color={theme.primary} accessibilityLabel={t('room.loading')} />
    );
  }

  return (
    <ScrollView ref={scroll} contentContainerStyle={styles.list}>
      {thread.map((item) =>
        item.type === 'day' ? (
          <AppText key={item.key} variant="caption" color="textSecondary" style={styles.day}>
            {dayLabel(item.day)}
          </AppText>
        ) : (
          <View
            key={item.key}
            onLayout={
              item.id === target.id
                ? (event) => {
                    if (placed.current) return;
                    placed.current = true;
                    const y = Math.max(0, event.nativeEvent.layout.y - LEAD);
                    scroll.current?.scrollTo({ y, animated: false });
                  }
                : undefined
            }
            style={
              item.id === target.id && [
                styles.hit,
                { backgroundColor: theme.blush, boxShadow: `0 0 16px 2px ${theme.couple}55` },
              ]
            }
          >
            {/* No ticks and no options: this is for reading. */}
            <MessageBubble
              item={{ ...item, tick: null, id: null }}
              partnerName={partnerName}
              onRetry={nothing}
              onDiscard={nothing}
              onLongPress={nothing}
            />
          </View>
        ),
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  day: { alignSelf: 'center', paddingVertical: Spacing.two },
  hit: { borderRadius: Radius.xl, paddingHorizontal: Spacing.one },
});
