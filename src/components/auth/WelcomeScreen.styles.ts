import { StyleSheet } from 'react-native';

import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';

export const styles = StyleSheet.create({
  notice: {
    backgroundColor: palette.warningSubtle,
    borderWidth: borderWidth.default,
    borderColor: palette.warning,
    borderRadius: radii.input,
    padding: spacing.md,
  },
  noticeText: {
    ...typography.caption,
    color: palette.warning,
  },
  highlights: {
    gap: spacing.sm,
  },
  highlightItem: {
    ...typography.body,
    color: palette.textSecondary,
  },
  actions: {
    gap: spacing.md,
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
  secondaryButton: {
    backgroundColor: palette.surface,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.button,
    minHeight: touchTarget.android,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  secondaryButtonPressed: {
    backgroundColor: palette.surfaceSubtle,
  },
  secondaryButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: palette.textPrimary,
  },
  calcLink: {
    minHeight: touchTarget.ios,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  calcLinkText: {
    ...typography.label,
    color: palette.primary,
    textAlign: 'center',
  },
});
