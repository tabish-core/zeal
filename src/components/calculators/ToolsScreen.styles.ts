import { StyleSheet } from 'react-native';

import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';

export const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  sectionTitle: {
    ...typography.label,
    color: palette.textSecondary,
    textTransform: 'uppercase',
  },
  actionCard: {
    backgroundColor: palette.surface,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.card,
    padding: spacing.lg,
    gap: spacing.sm,
    minHeight: touchTarget.android,
  },
  actionCardPressed: {
    backgroundColor: palette.surfaceSubtle,
  },
  actionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  actionTitle: {
    ...typography.sectionTitle,
    color: palette.textPrimary,
  },
  actionDescription: {
    ...typography.body,
    color: palette.textSecondary,
  },
  activeBadge: {
    backgroundColor: palette.successSubtle,
    borderRadius: radii.badge,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  activeBadgeText: {
    ...typography.caption,
    color: palette.success,
  },
});
