import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';

export interface AuthFieldProps extends Omit<TextInputProps, 'style' | 'secureTextEntry'> {
  label: string;
  error?: string | null;
  isPassword?: boolean;
}

export function AuthField({ label, error, isPassword = false, ...inputProps }: AuthFieldProps) {
  const [hidden, setHidden] = useState(isPassword);

  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputRow, error ? styles.inputRowError : null]}>
        <TextInput
          {...inputProps}
          secureTextEntry={isPassword && hidden}
          placeholderTextColor={palette.textSecondary}
          style={styles.input}
          accessibilityLabel={inputProps.accessibilityLabel ?? label}
        />
        {isPassword ? (
          <Pressable
            onPress={() => setHidden((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? `Show ${label.toLowerCase()}` : `Hide ${label.toLowerCase()}`}
            accessibilityState={{ checked: !hidden }}
            hitSlop={8}
            style={styles.toggleButton}
          >
            <Text style={styles.toggleText}>{hidden ? 'Show' : 'Hide'}</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={styles.errorText} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: spacing.xs,
  },
  label: {
    ...typography.label,
    color: palette.textPrimary,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: palette.surfaceSubtle,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.input,
    paddingHorizontal: spacing.md,
    minHeight: touchTarget.android,
  },
  inputRowError: {
    borderColor: palette.danger,
    backgroundColor: palette.dangerSubtle,
  },
  input: {
    flex: 1,
    ...typography.body,
    color: palette.textPrimary,
    paddingVertical: spacing.sm,
  },
  toggleButton: {
    minHeight: touchTarget.ios,
    justifyContent: 'center',
    paddingLeft: spacing.sm,
  },
  toggleText: {
    ...typography.label,
    color: palette.primary,
  },
  errorText: {
    ...typography.caption,
    color: palette.danger,
  },
});

