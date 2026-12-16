import { Image, StyleSheet, View } from 'react-native';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

import { Icon } from './icon';
import { AppText } from './text';

export type AvatarProps = {
  name: string;
  uri?: string | null;
  size?: number;
  /** Shows a small tick badge: this person finished. */
  done?: boolean;
};

// Muted hues that keep white-ish text readable (light) or dark text readable (dark).
const TINTS_LIGHT = ['#0F6B5C', '#8A5A00', '#2F5D8A', '#7A3E6B', '#8C4A2F', '#4C6B2A'];
const TINTS_DARK = ['#4FC3A7', '#E3B04B', '#7FB2E5', '#D79BC8', '#E8A583', '#A4CF74'];

/** Stable index from a name, so a person keeps the same color everywhere. */
export function tintIndex(name: string, count: number): number {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return h % count;
}

/** First letter of up to two words, for the placeholder. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((p) => Array.from(p)[0])
    .join('');
}

/** A round face: the photo when there is one, else the name's initials on a stable tint; `done` adds a tick. */
export function Avatar({ name, uri, size = 40, done = false }: AvatarProps) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const tints = dark ? TINTS_DARK : TINTS_LIGHT;
  const bg = tints[tintIndex(name, tints.length)];

  const badge = Math.max(12, Math.round(size * 0.4));

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={name}
      style={{ width: size, height: size }}
    >
      <View
        style={[
          styles.base,
          { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
        ]}
      >
        {uri ? (
          <Image source={{ uri }} style={{ width: size, height: size }} />
        ) : (
          <AppText
            variant="label"
            style={{
              color: dark ? theme.onPrimary : '#FFFFFF',
              fontSize: size * 0.38,
              lineHeight: size * 0.5,
            }}
          >
            {initials(name)}
          </AppText>
        )}
      </View>
      {done ? (
        <View
          style={[
            styles.badge,
            {
              width: badge,
              height: badge,
              borderRadius: badge / 2,
              backgroundColor: theme.success,
              borderColor: theme.surface,
            },
          ]}
        >
          <Icon name="check" size={badge - 5} color={theme.surface} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  badge: {
    position: 'absolute',
    end: -2,
    bottom: -2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
});
