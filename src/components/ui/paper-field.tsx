import type { ComponentRef, Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { FontFamily, Radius, Spacing, Typography } from '@/constants/theme';

import { AppText } from './text';
import { useWarm } from './warm';

export type PaperFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

/** A sheet of cream paper lying a little crooked, to write on. */
export function PaperField({ label, multiline, ...rest }: PaperFieldProps) {
  const warm = useWarm();
  return (
    <View style={styles.wrap}>
      <AppText variant="label" color="textSecondary" style={styles.label}>
        {label}
      </AppText>
      <View style={[styles.sheet, { backgroundColor: warm.paper }]}>
        <TextInput
          maxFontSizeMultiplier={1.5}
          {...rest}
          multiline={multiline}
          accessibilityLabel={label}
          placeholderTextColor={warm.inkMuted}
          selectionColor={warm.heart}
          cursorColor={warm.ink}
          style={[styles.input, multiline && styles.tall, { color: warm.ink }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  label: { textAlign: 'center' },
  sheet: {
    borderRadius: Radius.sm,
    marginHorizontal: Spacing.two,
    transform: [{ rotate: '-1.2deg' }],
    elevation: 6,
  },
  input: {
    fontFamily: FontFamily.regular,
    fontSize: Typography.heading.fontSize,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  tall: { minHeight: 148, textAlignVertical: 'top' },
});
