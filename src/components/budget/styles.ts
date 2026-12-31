import {
  borderWidth,
  palette,
  radii,
  spacing,
  touchTarget,
  typography,
} from "@/constants/theme";
import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  monthRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  monthButton: {
    minHeight: touchTarget.ios,
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
  },
  monthButtonText: {
    ...typography.label,
    color: palette.primary,
  },
  monthLabel: {
    ...typography.sectionTitle,
    color: palette.textPrimary,
  },
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  content: {
    gap: spacing.xl,
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
  },
  overviewCard: {
    backgroundColor: palette.surface,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.card,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  overviewEyebrow: {
    ...typography.label,
    color: palette.textSecondary,
  },
  overviewAmount: {
    ...typography.display,
    color: palette.textPrimary,
  },
  overviewGrid: {
    flexDirection: "row",
    gap: spacing.md,
    borderTopWidth: borderWidth.default,
    borderTopColor: palette.border,
    paddingTop: spacing.md,
    marginTop: spacing.xs,
  },
  overviewStat: {
    flex: 1,
    gap: 2,
  },
  statLabel: {
    ...typography.caption,
    color: palette.textSecondary,
  },
  statValue: {
    ...typography.sectionTitle,
    color: palette.textPrimary,
  },
  noteText: {
    ...typography.caption,
    color: palette.textSecondary,
  },
  section: {
    gap: spacing.md,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.sectionTitle,
    color: palette.textPrimary,
  },
  list: {
    gap: spacing.md,
  },
  rowCard: {
    backgroundColor: palette.surface,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.card,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  rowMain: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    ...typography.body,
    fontWeight: "600",
    color: palette.textPrimary,
  },
  rowMeta: {
    ...typography.caption,
    color: palette.textSecondary,
  },
  rowAmount: {
    ...typography.sectionTitle,
    color: palette.textPrimary,
  },
  rowActions: {
    flexDirection: "row",
    gap: spacing.lg,
    borderTopWidth: borderWidth.default,
    borderTopColor: palette.border,
    paddingTop: spacing.sm,
  },
  emptyCard: {
    backgroundColor: palette.surface,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.card,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  emptyTitle: {
    ...typography.body,
    fontWeight: "600",
    color: palette.textPrimary,
  },
  emptyText: {
    ...typography.body,
    color: palette.textSecondary,
  },
  formCard: {
    backgroundColor: palette.surface,
    borderWidth: borderWidth.default,
    borderColor: palette.primary,
    borderRadius: radii.card,
    padding: spacing.lg,
    gap: spacing.md,
  },
  formTitle: {
    ...typography.sectionTitle,
    color: palette.textPrimary,
  },
  fieldGroup: {
    gap: spacing.xs,
  },
  label: {
    ...typography.label,
    color: palette.textPrimary,
  },
  textInput: {
    backgroundColor: palette.surfaceSubtle,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.input,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: touchTarget.ios,
    ...typography.body,
    color: palette.textPrimary,
  },
  currencyRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: palette.surfaceSubtle,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.input,
    paddingHorizontal: spacing.md,
    minHeight: touchTarget.ios,
  },
  currencyPrefix: {
    ...typography.body,
    color: palette.textSecondary,
    marginRight: spacing.xs,
  },
  currencyInput: {
    flex: 1,
    ...typography.body,
    color: palette.textPrimary,
    paddingVertical: spacing.sm,
  },
  segmentRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  segmentButton: {
    flex: 1,
    minHeight: touchTarget.ios,
    borderRadius: radii.button,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    backgroundColor: palette.surfaceSubtle,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
  },
  segmentButtonSelected: {
    borderColor: palette.primary,
    backgroundColor: palette.surface,
  },
  segmentText: {
    ...typography.label,
    color: palette.textSecondary,
  },
  segmentTextSelected: {
    color: palette.primary,
  },
  formActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  formRightActions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  splitHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  percentGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  percentField: {
    width: "47%",
    gap: spacing.xs,
  },
  percentInputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: palette.surfaceSubtle,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.input,
    paddingHorizontal: spacing.md,
    minHeight: touchTarget.ios,
  },
  percentInput: {
    flex: 1,
    ...typography.body,
    color: palette.textPrimary,
    paddingVertical: spacing.xs,
  },
  percentSuffix: {
    ...typography.body,
    color: palette.textSecondary,
  },
  inputError: {
    borderColor: palette.danger,
    backgroundColor: palette.dangerSubtle,
  },
  bucketCard: {
    backgroundColor: palette.surface,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.card,
    padding: spacing.lg,
    gap: spacing.md,
  },
  bucketTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  bucketTitle: {
    ...typography.sectionTitle,
    color: palette.textPrimary,
  },
  bucketAmountCol: {
    alignItems: "flex-end",
    gap: 2,
  },
  plannedLabel: {
    ...typography.caption,
    color: palette.textSecondary,
  },
  bucketAmount: {
    ...typography.sectionTitle,
    color: palette.textPrimary,
  },
  progressTrack: {
    height: 6,
    borderRadius: radii.badge,
    backgroundColor: palette.surfaceSubtle,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: palette.primary,
  },
  progressFillDanger: {
    backgroundColor: palette.danger,
  },
  subPotMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  subPotList: {
    borderTopWidth: borderWidth.default,
    borderTopColor: palette.border,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  subPotRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  subPotName: {
    ...typography.body,
    color: palette.textPrimary,
  },
  subPotAmount: {
    ...typography.body,
    fontWeight: "600",
    color: palette.textPrimary,
  },
  subPotActions: {
    flexDirection: "row",
    gap: spacing.md,
  },
  inlineForm: {
    borderTopWidth: borderWidth.default,
    borderTopColor: palette.border,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  addSubPotButton: {
    alignSelf: "flex-start",
    borderRadius: radii.button,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: touchTarget.ios,
    justifyContent: "center",
  },
  badge: {
    backgroundColor: palette.surfaceSubtle,
    borderRadius: radii.badge,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  badgeSuccess: {
    backgroundColor: palette.successSubtle,
  },
  badgeDanger: {
    backgroundColor: palette.dangerSubtle,
  },
  badgeText: {
    ...typography.caption,
    color: palette.textSecondary,
  },
  badgeTextSuccess: {
    color: palette.success,
  },
  badgeTextDanger: {
    color: palette.danger,
  },
  primaryButton: {
    backgroundColor: palette.primary,
    borderRadius: radii.button,
    minHeight: touchTarget.ios,
    paddingHorizontal: spacing.lg,
    justifyContent: "center",
    alignItems: "center",
  },
  primaryButtonPressed: {
    backgroundColor: palette.primaryPressed,
  },
  primaryButtonDisabled: {
    opacity: 0.45,
  },
  primaryButtonText: {
    ...typography.label,
    fontWeight: "600",
    color: palette.surface,
  },
  secondaryButton: {
    backgroundColor: palette.surface,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.button,
    minHeight: touchTarget.ios,
    paddingHorizontal: spacing.md,
    justifyContent: "center",
    alignItems: "center",
  },
  secondaryButtonPressed: {
    backgroundColor: palette.surfaceSubtle,
  },
  secondaryButtonText: {
    ...typography.label,
    color: palette.primary,
  },
  ghostButton: {
    borderRadius: radii.button,
    minHeight: touchTarget.ios,
    paddingHorizontal: spacing.md,
    justifyContent: "center",
    alignItems: "center",
  },
  ghostButtonText: {
    ...typography.label,
    color: palette.textSecondary,
  },
  linkAction: {
    minHeight: 32,
    justifyContent: "center",
  },
  linkActionText: {
    ...typography.label,
    color: palette.primary,
  },
  dangerActionText: {
    ...typography.label,
    color: palette.danger,
  },
  dangerText: {
    color: palette.danger,
  },
  errorText: {
    ...typography.caption,
    color: palette.danger,
  },
});
