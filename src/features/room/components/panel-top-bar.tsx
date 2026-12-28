import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, IconButton, SearchField, type IconName } from '@/components/ui';
import { Radius, Sizes, Spacing, hitSlopFor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { NUMBER_LINE_ROW } from '@/lib/rtl';

export type PanelTab = 'emoji' | 'stickers' | 'sounds';

const TABS: { value: PanelTab; icon: IconName }[] = [
  { value: 'emoji', icon: 'emoticon-happy-outline' },
  { value: 'stickers', icon: 'sticker-emoji' },
  { value: 'sounds', icon: 'music-note' },
];

const SEGMENT = 36;

/**
 * The one row over the drawer: search on the left, the three tabs in a capsule, and backspace on
 * the right of the emojis. While searching, the whole row is the search field. The sides are the
 * same in both languages.
 */
export function PanelTopBar({
  tab,
  onTab,
  query,
  onQuery,
  onBackspace,
}: {
  tab: PanelTab;
  onTab: (tab: PanelTab) => void;
  /** Null when not searching. */
  query: string | null;
  onQuery: (query: string | null) => void;
  onBackspace: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();

  if (query !== null) {
    return (
      <View style={[styles.bar, NUMBER_LINE_ROW]}>
        <IconButton
          icon="close"
          size={22}
          accessibilityLabel={t('panel.closeSearch')}
          onPress={() => onQuery(null)}
        />
        <View style={styles.field}>
          <SearchField
            autoFocus
            value={query}
            onChangeText={onQuery}
            placeholder={t('panel.searchHint')}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.bar, NUMBER_LINE_ROW]}>
      <IconButton
        icon="magnify"
        size={22}
        accessibilityLabel={t('panel.search')}
        onPress={() => onQuery('')}
      />
      <View style={styles.middle}>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={t('panel.tabs')}
          style={[styles.capsule, { borderColor: theme.border }]}
        >
          {TABS.map(({ value, icon }, index) => (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityLabel={t(`panel.${value}`)}
              accessibilityState={{ selected: value === tab }}
              hitSlop={{ top: hitSlopFor(SEGMENT), bottom: hitSlopFor(SEGMENT) }}
              onPress={() => onTab(value)}
              style={[
                styles.segment,
                index > 0 && { borderStartWidth: 1, borderStartColor: theme.border },
                value === tab && { backgroundColor: theme.blush },
              ]}
            >
              <Icon name={icon} size={22} color={value === tab ? 'onBlush' : 'textSecondary'} />
            </Pressable>
          ))}
        </View>
      </View>
      {tab === 'emoji' ? (
        <IconButton
          icon="backspace-outline"
          size={22}
          accessibilityLabel={t('panel.backspace')}
          onPress={onBackspace}
        />
      ) : (
        // Keeps the capsule in the middle.
        <View style={styles.side} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingBottom: Spacing.two,
  },
  field: { flex: 1 },
  middle: { flex: 1, alignItems: 'center' },
  capsule: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 220,
    borderWidth: 1,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  segment: { flex: 1, height: SEGMENT, alignItems: 'center', justifyContent: 'center' },
  side: { width: Sizes.iconButton },
});
