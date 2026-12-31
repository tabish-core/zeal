import { StyleSheet } from 'react-native';

import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';

export const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  rowBorder: {
    borderTopWidth: borderWidth.default,
    borderTopColor: palette.border,
  },
  rowLabel: {
    ...typography.body,
    color: palette.textSecondary,
  },
  rowValue: {
    ...typography.body,
    fontWeight: '600',
    color: palette.textPrimary,
    flexShrink: 1,
    textAlign: 'right',
  },
  signOutButton: {
    marginTop: spacing.md,
    borderWidth: borderWidth.default,
    borderColor: palette.danger,
    backgroundColor: palette.surface,
    borderRadius: radii.button,
    minHeight: touchTarget.android,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  signOutButtonPressed: {
    backgroundColor: palette.dangerSubtle,
  },
  signOutText: {
    ...typography.body,
    fontWeight: '600',
    color: palette.danger,
  },
});
