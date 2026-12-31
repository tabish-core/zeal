import { StyleSheet } from 'react-native';

import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  content: {
    gap: spacing.lg,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  header: {
    gap: spacing.xs,
  },
  title: {
    ...typography.screenTitle,
    color: palette.textPrimary,
  },
  subtitle: {
    ...typography.body,
    color: palette.textSecondary,
  },
  card: {
    backgroundColor: palette.surface,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.card,
    padding: spacing.lg,
    gap: spacing.sm,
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
  currencyPrefix: {
    ...typography.sectionTitle,
    color: palette.textSecondary,
    marginRight: spacing.xs,
  },
  incomeInput: {
    flex: 1,
    ...typography.sectionTitle,
    color: palette.textPrimary,
    paddingVertical: spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.sectionTitle,
    color: palette.textPrimary,
  },
  totalBadge: {
    borderRadius: radii.badge,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  totalBadgeSuccess: {
    backgroundColor: palette.successSubtle,
  },
  totalBadgeDanger: {
    backgroundColor: palette.dangerSubtle,
  },
  totalBadgeText: {
    ...typography.label,
  },
  totalTextSuccess: {
    color: palette.success,
  },
  totalTextDanger: {
    color: palette.danger,
  },
  bannerError: {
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
  bucketList: {
    gap: spacing.md,
  },
  bucketCard: {
    backgroundColor: palette.surface,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.card,
    padding: spacing.lg,
    gap: spacing.md,
  },
  bucketTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  bucketText: {
    flex: 1,
    gap: spacing.xs,
  },
  bucketLabel: {
    ...typography.sectionTitle,
    color: palette.textPrimary,
  },
  bucketDescription: {
    ...typography.caption,
    color: palette.textSecondary,
  },
  percentColumn: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  percentFieldLabel: {
    ...typography.caption,
    color: palette.textSecondary,
  },
  percentInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: palette.surfaceSubtle,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.input,
    paddingHorizontal: spacing.sm,
    minHeight: touchTarget.ios,
    minWidth: 76,
  },
  percentInput: {
    ...typography.body,
    color: palette.textPrimary,
    textAlign: 'right',
    minWidth: 36,
    paddingVertical: spacing.xs,
  },
  percentSuffix: {
    ...typography.body,
    color: palette.textSecondary,
    marginLeft: spacing.xs,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    borderTopWidth: borderWidth.default,
    borderTopColor: palette.border,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  amountLabel: {
    ...typography.label,
    color: palette.textSecondary,
  },
  amountValue: {
    ...typography.display,
    color: palette.textPrimary,
    flexShrink: 1,
    textAlign: 'right',
  },
  summaryCard: {
    backgroundColor: palette.surfaceSubtle,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.card,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  summaryLabel: {
    ...typography.sectionTitle,
    color: palette.textPrimary,
  },
  summaryValue: {
    ...typography.screenTitle,
    color: palette.primary,
    flexShrink: 1,
    textAlign: 'right',
  },
  resetButton: {
    backgroundColor: palette.primary,
    borderRadius: radii.button,
    minHeight: touchTarget.android,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  resetButtonPressed: {
    backgroundColor: palette.primaryPressed,
  },
  resetButtonDisabled: {
    backgroundColor: palette.surfaceSubtle,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
  },
  resetButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: palette.surface,
  },
  resetButtonTextDisabled: {
    color: palette.textSecondary,
  },
});
