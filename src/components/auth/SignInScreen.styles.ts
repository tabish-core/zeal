import { StyleSheet } from 'react-native';

import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';

export const styles = StyleSheet.create({
  forgotLink: {
    alignSelf: 'flex-end',
    minHeight: touchTarget.ios,
    justifyContent: 'center',
  },
  linkText: {
    ...typography.label,
    color: palette.primary,
  },
  errorBanner: {
    backgroundColor: palette.dangerSubtle,
    borderWidth: borderWidth.default,
    borderColor: palette.danger,
    borderRadius: radii.input,
    padding: spacing.md,
    gap: spacing.xs,
  },
  errorBannerText: {
    ...typography.caption,
    color: palette.danger,
  },
  verifyLink: {
    minHeight: 32,
    justifyContent: 'center',
    alignSelf: 'flex-start',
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
  buttonDisabled: {
    opacity: 0.65,
  },
  primaryButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: palette.surface,
  },
  footerLink: {
    minHeight: touchTarget.ios,
    justifyContent: 'center',
  },
  footerText: {
    ...typography.label,
    color: palette.textSecondary,
  },
});
