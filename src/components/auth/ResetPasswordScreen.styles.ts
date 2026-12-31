import { StyleSheet } from 'react-native';

import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';

export const styles = StyleSheet.create({
  errorBanner: {
    backgroundColor: palette.dangerSubtle,
    borderWidth: borderWidth.default,
    borderColor: palette.danger,
    borderRadius: radii.input,
    padding: spacing.md,
  },
  errorText: {
    ...typography.caption,
    color: palette.danger,
  },
  primaryButton: {
    backgroundColor: palette.primary,
    borderRadius: radii.button,
    minHeight: touchTarget.android,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  primaryButtonPressed: {
    backgroundColor: palette.primaryPressed,
  },
  primaryButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: palette.surface,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
});
