import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { Icon } from '@/components/ui';
import { FontFamily, Spacing, Typography } from '@/constants/theme';

/** Real paper is the same cream by day and by night, with plum ink (the tree mockup). */
export const INK = {
  paper: '#F8EDE3',
  ink: '#4A1F36',
  soft: '#85546A',
  rose: '#D96688',
  rope: '#C9A27C',
  blank: '#EBD9CB',
} as const;

const SHADOW = {
  shadowColor: '#2B0F22',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.22,
  shadowRadius: 10,
  elevation: 6,
} as const;

/** A sheet or card of paper, tilted a little. */
export function Paper({
  children,
  tilt = 0,
  style,
}: {
  children: ReactNode;
  /** Degrees. */
  tilt?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.paper, { transform: [{ rotate: `${tilt}deg` }] }, style]}>{children}</View>
  );
}

/** A short rope with a heart pin, for whatever hangs under it. */
export function Rope({ length = 36 }: { length?: number }) {
  return (
    <View
      style={styles.rope}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[styles.string, { height: length }]} />
      <View style={styles.pin}>
        <Icon name="heart" size={20} color={INK.rose} />
      </View>
    </View>
  );
}

/** The photo at its own shape, within limits so a very tall one stays on screen. */
export function Photo({ uri, label }: { uri: string; label: string }) {
  const [ratio, setRatio] = useState(1);
  return (
    <Image
      source={{ uri }}
      style={[styles.photo, { aspectRatio: ratio }]}
      contentFit="cover"
      accessibilityLabel={label}
      onLoad={({ source }) =>
        setRatio(Math.min(1.6, Math.max(0.75, source.width / source.height || 1)))
      }
    />
  );
}

/** Writing straight onto the paper: no box and no border. */
export function PaperInput({
  multiline,
  style,
  ...rest
}: Omit<TextInputProps, 'style'> & { style?: TextInputProps['style'] }) {
  return (
    <TextInput
      maxFontSizeMultiplier={1.5}
      multiline={multiline}
      placeholderTextColor={INK.soft}
      selectionColor={INK.rose}
      cursorColor={INK.ink}
      style={[styles.input, multiline ? styles.lines : styles.single, style]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  paper: { backgroundColor: INK.paper, borderRadius: 6, padding: Spacing.snug, ...SHADOW },
  rope: { alignItems: 'center', marginBottom: -10, zIndex: 1, elevation: 8 },
  string: { width: 2, backgroundColor: INK.rope },
  pin: { marginTop: -4 },
  photo: { width: '100%', borderRadius: 3, backgroundColor: INK.blank },
  input: {
    color: INK.ink,
    fontFamily: FontFamily.regular,
    fontSize: Typography.body.fontSize,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
  },
  single: { fontFamily: FontFamily.love, textAlign: 'center', minHeight: 48 },
  lines: { minHeight: 120, textAlignVertical: 'top' },
});
