import { useState, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { FontFamily, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

import { Icon } from './icon';
import { AppText } from './text';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  helper?: string;
  /** When set the field turns red and the message is announced. */
  error?: string;
  /** Lets a form move focus to the next field. */
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

export function TextField({
  label,
  helper,
  error,
  secureTextEntry,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const isSecret = !!secureTextEntry;
  const borderColor = error ? theme.error : focused ? theme.primary : theme.border;

  return (
    <View style={styles.wrap}>
      <AppText variant="label" color="textSecondary">
        {label}
      </AppText>
      <View
        style={[
          styles.box,
          { backgroundColor: theme.surface, borderColor, borderWidth: focused || error ? 2 : 1 },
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
          style={[styles.input, { color: theme.text }]}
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
    minHeight: 52,
    borderRadius: Radius.md,
    paddingStart: Spacing.three,
  },
  input: {
    flex: 1,
    minHeight: 52,
    fontFamily: FontFamily.regular,
    fontSize: Typography.body.fontSize,
    paddingVertical: Spacing.two,
  },
  toggle: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
