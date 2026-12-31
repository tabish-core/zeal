import { StyleSheet } from "react-native";

import { palette, radii, spacing, touchTarget, typography } from "@/constants/theme";

export const styles = StyleSheet.create({
  freshness: { ...typography.caption, color: palette.textSecondary },
  skeletonCard: {
    height: 120,
    backgroundColor: palette.surfaceSubtle,
    borderRadius: radii.card,
  },
  recoveryButton: {
    backgroundColor: palette.primary,
    borderRadius: radii.button,
    minHeight: touchTarget.android,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    marginTop: spacing.xs,
  },
  recoveryButtonText: {
    ...typography.body,
    fontWeight: "600",
    color: palette.surface,
  },
});
