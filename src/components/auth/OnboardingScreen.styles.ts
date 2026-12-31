import { StyleSheet } from 'react-native';

import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';

export const styles = StyleSheet.create({
  currencyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: palette.surfaceSubtle,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.input,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  currencyLabel: {
    ...typography.label,
    color: palette.textSecondary,
  },
  currencyValue: {
    ...typography.body,
    fontWeight: '600',
    color: palette.textPrimary,
  },
  buckets: {
    gap: spacing.xs,
    borderTopWidth: borderWidth.default,
    borderTopColor: palette.border,
    paddingTop: spacing.md,
  },
  bucketsTitle: {
    ...typography.label,
    color: palette.textPrimary,
    marginBottom: spacing.xs,
  },
  bucketRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  bucketName: {
    ...typography.caption,
    fontWeight: '600',
    color: palette.textPrimary,
  },
  bucketDetail: {
    ...typography.caption,
    color: palette.textSecondary,
  },
  bucketsNote: {
    ...typography.caption,
    color: palette.textSecondary,
    marginTop: spacing.xs,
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
