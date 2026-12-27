import { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
} from 'react-native';

import { AppText, BottomSheet } from '@/components/ui';
import { FontFamily, MinTarget, Radius, Sizes, Spacing, Typography } from '@/constants/theme';
import { useKeyboardOpen } from '@/hooks/use-keyboard-open';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';
import { haptic } from '@/lib/motion';

import { REACTION_GROUPS, type ReactionGroup } from '../catalog';
import { searchEmojis } from '../search';
import { useRecentReactions } from '../use-recent-reactions';

type Tab = 'recent' | ReactionGroup;

const ICONS: Record<Tab, string> = {
  recent: '🕘',
  smileys: '😀',
  people: '👋',
  animals: '🐻',
  food: '🍔',
  travel: '🚗',
  activities: '⚽',
  objects: '💡',
  symbols: '🔣',
  flags: '🏳️',
};

/**
 * Every emoji, one category at a time or found by its name, opening on the last used. One tap
 * reacts and closes.
 */
export function MoreReactionsSheet({
  visible,
  userId,
  mine,
  onPick,
  onClose,
}: {
  visible: boolean;
  userId: string;
  mine: string | null;
  onPick: (emoji: string) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { recent, used } = useRecentReactions(userId);
  const window = useWindowDimensions();
  const [chosen, setChosen] = useState<Tab | null>(null);
  const keyboardOpen = useKeyboardOpen();
  const [query, setQuery] = useState('');
  // The next opening starts without the last search.
  if (!visible && query) setQuery('');
  const searching = query.trim().length > 0;
  const found = useMemo(() => searchEmojis(query), [query]);
  const tabs = [
    ...(recent.length > 0 ? [{ id: 'recent' as const, emojis: recent }] : []),
    ...REACTION_GROUPS,
  ];
  const tab = tabs.find((group) => group.id === chosen) ?? tabs[0];
  const width = window.width - Sizes.sheetPadding * 2;
  const columns = Math.max(1, Math.floor(width / MinTarget));
  const title = searching ? t('reaction.results') : t(`reaction.group.${tab.id}` as MessageKey);
  return (
    <BottomSheet
      visible={visible}
      onDismiss={onClose}
      accessibilityLabel={t('reaction.moreTitle')}
      // The grid scrolls by itself, and only as many rows as show are drawn.
      fixed
    >
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('reaction.search')}
        accessibilityLabel={t('reaction.search')}
        placeholderTextColor={theme.textSecondary}
        selectionColor={theme.primary}
        autoCorrect={false}
        returnKeyType="search"
        maxFontSizeMultiplier={1.5}
        style={[styles.search, { backgroundColor: theme.pill, color: theme.text }]}
      />
      {searching ? null : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          accessibilityRole="tablist"
        >
          {tabs.map((group) => (
            <Pressable
              key={group.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: group.id === tab.id }}
              accessibilityLabel={t(`reaction.group.${group.id}` as MessageKey)}
              onPress={() => setChosen(group.id)}
              style={[styles.item, group.id === tab.id && { backgroundColor: theme.pill }]}
            >
              <AppText style={styles.tab} maxFontSizeMultiplier={1.3}>
                {ICONS[group.id]}
              </AppText>
            </Pressable>
          ))}
        </ScrollView>
      )}
      <AppText variant="label" color="textSecondary" accessibilityRole="header">
        {title}
      </AppText>
      <FlatList
        // A new list for each category, so it starts at its top.
        key={`${searching ? 'search' : tab.id}-${columns}`}
        data={searching ? found : tab.emojis}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<AppText color="textSecondary">{t('reaction.noResults')}</AppText>}
        keyExtractor={(emoji) => emoji}
        numColumns={columns}
        initialNumToRender={8}
        windowSize={5}
        // Shorter with the keyboard up, so the field stays on the screen.
        style={{ height: Math.round(window.height * (keyboardOpen ? 0.22 : 0.4)) }}
        renderItem={({ item: emoji }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: mine === emoji }}
            accessibilityLabel={t(mine === emoji ? 'reaction.remove' : 'reaction.add', { emoji })}
            onPress={() => {
              haptic.tap();
              if (mine !== emoji) used(emoji);
              onPick(emoji);
            }}
            style={[
              styles.item,
              { width: width / columns },
              mine === emoji && { backgroundColor: theme.blush },
            ]}
          >
            <AppText style={styles.emoji} maxFontSizeMultiplier={1.3}>
              {emoji}
            </AppText>
          </Pressable>
        )}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  item: {
    minWidth: MinTarget,
    height: MinTarget,
    marginBottom: Spacing.half,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  search: {
    minHeight: MinTarget,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    fontFamily: FontFamily.regular,
    fontSize: Typography.body.fontSize,
  },
  tab: { fontSize: 22, lineHeight: 30 },
  emoji: { fontSize: 26, lineHeight: 36 },
});
