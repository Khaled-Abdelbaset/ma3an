import { memo, useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText, Icon, SearchField, useDrawerScroll, type IconName } from '@/components/ui';
import { MaxContentWidth, MinTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';
import { haptic } from '@/lib/motion';

import { REACTION_GROUPS, type ReactionGroup } from '../catalog';
import { HEADING_HEIGHT, ROW_HEIGHT, emojiGrid, sectionAt, type GridRow } from '../emoji-grid';
import { searchEmojis } from '../search';
import { useRecentReactions } from '../use-recent-reactions';

type SectionId = 'recent' | ReactionGroup;

/** Line icons, so that the bar reads as tabs and not as more emojis. */
const ICONS: Record<SectionId, IconName> = {
  recent: 'clock-outline',
  smileys: 'emoticon-happy-outline',
  people: 'hand-back-right-outline',
  animals: 'paw-outline',
  food: 'food-apple-outline',
  travel: 'car-outline',
  activities: 'soccer',
  objects: 'lightbulb-outline',
  symbols: 'shape-outline',
  flags: 'flag-outline',
};

const titleKey = (id: SectionId) => `reaction.group.${id}` as MessageKey;

type CellsProps = {
  emojis: string[];
  columns: number;
  selected?: string | null;
  onPick: (emoji: string) => void;
};

const Cells = memo(function Cells({ emojis, columns, selected, onPick }: CellsProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      {emojis.map((emoji) => (
        <Pressable
          key={emoji}
          accessibilityRole="button"
          accessibilityState={{ selected: selected === emoji }}
          accessibilityLabel={
            selected === undefined
              ? emoji
              : t(selected === emoji ? 'reaction.remove' : 'reaction.add', { emoji })
          }
          onPress={() => onPick(emoji)}
          style={({ pressed }) => [
            styles.cell,
            { width: `${100 / columns}%` },
            selected === emoji && { backgroundColor: theme.blush },
            pressed && styles.pressed,
          ]}
        >
          <AppText style={styles.emoji} maxFontSizeMultiplier={1.3}>
            {emoji}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
});

/**
 * Every emoji in one long list, the last used first, each group under its title, with the groups
 * as tabs along the bottom; or those found by name. Used to react and to type.
 */
export function EmojiBrowser({
  userId,
  selected,
  onPick,
  trailing,
}: {
  userId: string;
  /** The reaction already given, marked. Left out when typing. */
  selected?: string | null;
  onPick: (emoji: string) => void;
  /** Beside the search field. */
  trailing?: ReactNode;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { recent, loaded, used } = useRecentReactions(userId);
  // As they were when this opened: a pick must not move the emojis from under the finger.
  const [seen, setSeen] = useState<string[] | null>(null);
  if (loaded && seen === null) setSeen(recent);
  const [query, setQuery] = useState('');
  const searching = query.trim().length > 0;
  const columns = Math.max(
    1,
    Math.floor((Math.min(width, MaxContentWidth) - Spacing.two * 2) / MinTarget),
  );
  const grid = useMemo(
    () =>
      searching
        ? emojiGrid<SectionId>([{ id: 'smileys', emojis: searchEmojis(query) }], columns, false)
        : emojiGrid<SectionId>([{ id: 'recent', emojis: seen ?? [] }, ...REACTION_GROUPS], columns),
    [searching, query, columns, seen],
  );
  const list = useRef<FlatList<GridRow<SectionId>>>(null);
  const [at, setAt] = useState<SectionId | null>(null);
  const current = at ?? grid.starts[0]?.id;
  const listKey = `${searching}-${columns}`;
  const scroll = useDrawerScroll(listKey);

  const pick = useCallback(
    (emoji: string) => {
      haptic.tap();
      if (selected !== emoji) used(emoji);
      onPick(emoji);
    },
    [selected, used, onPick],
  );

  return (
    <View style={styles.fill}>
      <View style={styles.top}>
        <View style={styles.fill}>
          <SearchField value={query} onChangeText={setQuery} placeholder={t('reaction.search')} />
        </View>
        {trailing}
      </View>
      <FlatList
        {...scroll}
        onScroll={(e) => {
          scroll.onScroll(e);
          setAt(sectionAt(grid.starts, e.nativeEvent.contentOffset.y));
        }}
        // A new list for a search, so it starts at the top.
        key={listKey}
        ref={list}
        data={grid.rows}
        keyExtractor={(row) => row.key}
        getItemLayout={(_data, index) => ({
          length: grid.offsets[index + 1] - grid.offsets[index],
          offset: grid.offsets[index],
          index,
        })}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        keyboardShouldPersistTaps="handled"
        style={styles.fill}
        contentContainerStyle={styles.content}
        ListEmptyComponent={
          <AppText color="textSecondary" style={styles.none}>
            {t('reaction.noResults')}
          </AppText>
        }
        renderItem={({ item }) =>
          item.emojis === null ? (
            <AppText
              variant="label"
              color="textSecondary"
              accessibilityRole="header"
              numberOfLines={1}
              style={styles.heading}
            >
              {t(titleKey(item.section))}
            </AppText>
          ) : (
            <Cells emojis={item.emojis} columns={columns} selected={selected} onPick={pick} />
          )
        }
      />
      {searching ? null : (
        <View accessibilityRole="tablist" style={[styles.tabs, { borderTopColor: theme.border }]}>
          {grid.starts.map(({ id, offset }) => (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{ selected: id === current }}
              accessibilityLabel={t(titleKey(id))}
              onPress={() => {
                setAt(id);
                list.current?.scrollToOffset({ offset, animated: false });
              }}
              style={styles.tab}
            >
              <View style={[styles.mark, id === current && { backgroundColor: theme.pill }]}>
                <Icon
                  name={ICONS[id]}
                  size={22}
                  color={id === current ? 'text' : 'textSecondary'}
                />
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.one,
  },
  content: {
    paddingHorizontal: Spacing.two,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  none: { textAlign: 'center', padding: Spacing.four },
  heading: { height: HEADING_HEIGHT, paddingHorizontal: Spacing.two, paddingTop: Spacing.one },
  row: { height: ROW_HEIGHT, flexDirection: 'row' },
  cell: {
    height: ROW_HEIGHT,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
  emoji: { fontSize: 26, lineHeight: 36 },
  tabs: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, height: MinTarget, alignItems: 'center', justifyContent: 'center' },
  mark: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
