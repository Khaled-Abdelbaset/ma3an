import { Image, StyleSheet, View } from 'react-native';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './text';

export type AvatarProps = {
  name: string;
  uri?: string | null;
  size?: number;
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

export function Avatar({ name, uri, size = 44 }: AvatarProps) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const tints = dark ? TINTS_DARK : TINTS_LIGHT;
  const bg = tints[tintIndex(name, tints.length)];

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={name}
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
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
