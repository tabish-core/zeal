import { Pressable, StyleSheet, Text, View } from "react-native";

import { BudgetManagementView } from "@/components/budget/BudgetManagementView";
import { InfoCard, ScreenContainer } from "@/components/ScreenContainer";
import {
  palette,
  radii,
  spacing,
  touchTarget,
  typography,
} from "@/constants/theme";
import { useBudgetManagement } from "@/hooks/useBudgetManagement";

export default function BudgetScreen() {
  const {
    isLoading,
    hasBudgetData,
    isOffline,
    cachedAt,
    recoveryError,
    remoteError,
    saveError,
    recoverBudget,
    retryBudget,
    viewProps,
  } = useBudgetManagement();

  if (isLoading) {
    return (
      <ScreenContainer>
        <View style={styles.skeletonCard} />
        <View style={styles.skeletonCard} />
      </ScreenContainer>
    );
  }

  if (recoveryError) {
    return (
      <ScreenContainer title="Budget recovery">
        <InfoCard
          title="Could not restore saved budget"
          description={recoveryError}
        >
          <Pressable
            onPress={recoverBudget}
            accessibilityRole="button"
            accessibilityLabel="Start fresh with default budget"
            style={styles.recoveryButton}
          >
            <Text style={styles.recoveryButtonText}>Start fresh</Text>
          </Pressable>
        </InfoCard>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      {remoteError ? (
        <InfoCard title={isOffline ? "Offline" : "Could not load budget"} description={hasBudgetData ? `${remoteError} Showing saved budget data.` : remoteError}>
          <Pressable
            onPress={retryBudget}
            style={styles.recoveryButton}
          >
            <Text style={styles.recoveryButtonText}>Retry</Text>
          </Pressable>
        </InfoCard>
      ) : null}
      {saveError ? (
        <InfoCard title="Could not save" description={saveError} />
      ) : null}
      {cachedAt !== null ? <Text style={styles.freshness}>Saved data · last refreshed {new Date(cachedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</Text> : null}
      {hasBudgetData ? <BudgetManagementView {...viewProps} /> : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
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
