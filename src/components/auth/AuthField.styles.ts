import { StyleSheet } from 'react-native';

import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';

export const styles = StyleSheet.create({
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
