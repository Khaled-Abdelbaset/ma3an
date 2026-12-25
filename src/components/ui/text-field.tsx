import { useState, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { FontFamily, Radius, Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { isLatinInput } from '@/lib/direction';
import { START_ALIGN } from '@/lib/rtl';

import { Icon } from './icon';
import { SOFT_RADIUS, useSoftTone } from './soft';
import { AppText } from './text';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  helper?: string;
  /** When set the field turns red and the message is announced. */
  error?: string;
  /** A very round filled box with no border until it is focused. */
  soft?: boolean;
  /** Lets a form move focus to the next field. */
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

/** A labelled single-field input with helper and error text; Latin fields (email, password) stay left-to-right. */
export function TextField({
  label,
  helper,
  error,
  soft: asked,
  secureTextEntry,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const theme = useTheme();
  const tone = useSoftTone();
  // A screen may ask for it where the soft style is off.
  const soft = asked || tone !== null;
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const isSecret = !!secureTextEntry;
  // Email, password and URL are typed left-to-right in both languages, but still start at the
  // start edge so they line up with the label.
  const latin = isLatinInput({ ...rest, secureTextEntry });
  const borderColor = error
    ? theme.error
    : focused
      ? theme.primary
      : soft
        ? 'transparent'
        : theme.border;

  return (
    <View style={styles.wrap}>
      <AppText variant="label" color="textSecondary">
        {label}
      </AppText>
      <View
        style={[
          styles.box,
          { backgroundColor: theme.surface, borderColor, borderWidth: focused || error ? 2 : 1 },
          soft && {
            backgroundColor: tone === 'teal' ? theme.surfaceSoft : theme.pill,
            borderRadius: SOFT_RADIUS,
          },
          asked && {
            backgroundColor: theme.surfaceSoft,
            borderRadius: Radius.xl,
            borderWidth: 2,
            borderColor: focused || error ? borderColor : 'transparent',
          },
        ]}
      >
        <TextInput
          maxFontSizeMultiplier={1.5}
          {...rest}
          secureTextEntry={isSecret && hidden}
          accessibilityLabel={label}
          placeholderTextColor={theme.textSecondary}
          selectionColor={theme.primary}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            { color: theme.text },
            latin && { writingDirection: 'ltr', textAlign: START_ALIGN },
          ]}
        />
        {isSecret ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? t('ui.showPassword') : t('ui.hidePassword')}
            style={styles.toggle}
          >
            <Icon
              name={hidden ? 'eye-outline' : 'eye-off-outline'}
              size={22}
              color="textSecondary"
            />
          </Pressable>
        ) : null}
      </View>
      {error || helper ? (
        <AppText
          variant="caption"
          color={error ? 'error' : 'textSecondary'}
          accessibilityLiveRegion={error ? 'polite' : 'none'}
        >
          {error ?? helper}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.one },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: Sizes.field,
    borderRadius: Radius.md,
  },
  input: {
    flex: 1,
    minHeight: Sizes.field,
    fontFamily: FontFamily.regular,
    fontSize: Typography.body.fontSize,
    // Padding lives on the input itself (both sides), not on the box: in right-to-left the
    // text started at the border when only the box had start padding.
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  toggle: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
