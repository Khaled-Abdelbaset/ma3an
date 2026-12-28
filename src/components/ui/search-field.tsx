import { useEffect, useRef } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { FontFamily, MinTarget, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { useDrawer } from './drawer';

/** A one-line search pill. In a drawer it takes the drawer up with the keyboard. */
export function SearchField({
  value,
  onChangeText,
  placeholder,
  autoFocus,
}: {
  value: string;
  onChangeText: (text: string) => void;
  /** Also its spoken name. */
  placeholder: string;
  autoFocus?: boolean;
}) {
  const theme = useTheme();
  const { setTyping } = useDrawer();
  const focused = useRef(false);
  // A field taken away while focused never says it lost the keyboard.
  useEffect(
    () => () => {
      if (focused.current) setTyping(false);
    },
    [setTyping],
  );
  return (
    <TextInput
      value={value}
      autoFocus={autoFocus}
      onChangeText={onChangeText}
      onFocus={() => {
        focused.current = true;
        setTyping(true);
      }}
      onBlur={() => {
        focused.current = false;
        setTyping(false);
      }}
      placeholder={placeholder}
      accessibilityLabel={placeholder}
      placeholderTextColor={theme.textSecondary}
      selectionColor={theme.primary}
      autoCorrect={false}
      returnKeyType="search"
      maxFontSizeMultiplier={1.5}
      style={[styles.search, { backgroundColor: theme.pill, color: theme.text }]}
    />
  );
}

const styles = StyleSheet.create({
  search: {
    minHeight: MinTarget,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    fontFamily: FontFamily.regular,
    fontSize: Typography.body.fontSize,
  },
});
