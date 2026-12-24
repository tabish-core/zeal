import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { borderWidth, palette, radii, spacing, tabularNums, touchTarget, typography } from '@/constants/theme';
import type { BudgetSplitResult } from '@/services/budgetSplitResolver';
import type { BudgetBucket, Pence } from '@/types';

const BUCKET_META: ReadonlyArray<{ key: BudgetBucket; label: string; description: string }> = [
  { key: 'needs', label: 'Needs', description: 'Essentials, bills and groceries' },
  { key: 'wants', label: 'Wants', description: 'Dining, leisure and extras' },
  { key: 'savings', label: 'Savings', description: 'Emergency fund and goals' },
  { key: 'debt', label: 'Debt', description: 'Repayments above minimums' },
];

export interface BudgetCalculatorViewProps {
  incomeInput: string;
  onChangeIncome: (value: string) => void;
  incomeError: string | null;
  percentageInputs: Record<BudgetBucket, string>;
  onChangePercentage: (bucket: BudgetBucket, value: string) => void;
  percentageErrors: Partial<Record<BudgetBucket, string>>;
  percentageTotal: number;
  totalError: string | null;
  isDefaultSplit: boolean;
  onResetDefaults: () => void;
  result: BudgetSplitResult | null;
  formatGbp: (pence: Pence) => string;
}

export function BudgetCalculatorView({
  incomeInput,
  onChangeIncome,
  incomeError,
  percentageInputs,
  onChangePercentage,
  percentageErrors,
  percentageTotal,
  totalError,
  isDefaultSplit,
  onResetDefaults,
  result,
  formatGbp,
}: BudgetCalculatorViewProps) {
  const insets = useSafeAreaInsets();
  const isTotalValid = percentageTotal === 100 && !totalError;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: spacing.lg,
          paddingBottom: insets.bottom + spacing.xxxl,
          paddingLeft: Math.max(insets.left, spacing.lg),
          paddingRight: Math.max(insets.right, spacing.lg),
        },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Budget Split Calculator
        </Text>
        <Text style={styles.subtitle}>
          Enter your monthly take-home income in GBP and adjust each bucket percentage.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Monthly take-home income (GBP)</Text>
        <View style={[styles.inputRow, incomeError ? styles.inputRowError : null]}>
          <Text style={styles.currencyPrefix}>£</Text>
          <TextInput
            value={incomeInput}
            onChangeText={onChangeIncome}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={palette.textSecondary}
            style={[styles.incomeInput, tabularNums]}
            accessibilityLabel="Monthly take-home income in pounds"
            accessibilityHint="Enter an amount in GBP, up to two decimal places"
          />
        </View>
        {incomeError ? (
          <Text style={styles.errorText} accessibilityRole="alert">
            {incomeError}
          </Text>
        ) : null}
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          Your split
        </Text>
        <View
          style={[
            styles.totalBadge,
            isTotalValid ? styles.totalBadgeSuccess : styles.totalBadgeDanger,
          ]}
        >
          <Text
            style={[
              styles.totalBadgeText,
              tabularNums,
              isTotalValid ? styles.totalTextSuccess : styles.totalTextDanger,
            ]}
          >
            Total: {percentageTotal}% {isTotalValid ? '· Balanced' : '· Invalid'}
          </Text>
        </View>
      </View>

      {totalError ? (
        <View style={styles.bannerError} accessibilityRole="alert">
          <Text style={styles.errorText}>{totalError}</Text>
        </View>
      ) : null}

      <View style={styles.bucketList}>
        {BUCKET_META.map(({ key, label, description }) => {
          const fieldError = percentageErrors[key];
          const allocation = result?.buckets[key];

          return (
            <View key={key} style={styles.bucketCard}>
              <View style={styles.bucketTopRow}>
                <View style={styles.bucketText}>
                  <Text style={styles.bucketLabel}>{label}</Text>
                  <Text style={styles.bucketDescription}>{description}</Text>
                </View>

                <View style={styles.percentColumn}>
                  <Text style={styles.percentFieldLabel}>Share</Text>
                  <View style={[styles.percentInputRow, fieldError ? styles.inputRowError : null]}>
                    <TextInput
                      value={percentageInputs[key]}
                      onChangeText={(value) => onChangePercentage(key, value)}
                      keyboardType="number-pad"
                      maxLength={3}
                      style={[styles.percentInput, tabularNums]}
                      accessibilityLabel={`${label} percentage`}
                      accessibilityHint="Enter a whole number from 0 to 100"
                    />
                    <Text style={styles.percentSuffix}>%</Text>
                  </View>
                </View>
              </View>

              {fieldError ? (
                <Text style={styles.errorText} accessibilityRole="alert">
                  {fieldError}
                </Text>
              ) : null}

              <View style={styles.amountRow}>
                <Text style={styles.amountLabel}>Planned</Text>
                <Text style={[styles.amountValue, tabularNums]}>
                  {allocation ? formatGbp(allocation.amount) : '—'}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      <View style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>Total allocated</Text>
        <Text style={[styles.summaryValue, tabularNums]}>
          {result ? formatGbp(result.totalIncome) : '—'}
        </Text>
      </View>

      <Pressable
        onPress={onResetDefaults}
        disabled={isDefaultSplit}
        accessibilityRole="button"
        accessibilityLabel="Reset percentages to default 50, 20, 20, 10 split"
        accessibilityState={{ disabled: isDefaultSplit }}
        style={({ pressed }) => [
          styles.resetButton,
          isDefaultSplit ? styles.resetButtonDisabled : null,
          pressed && !isDefaultSplit ? styles.resetButtonPressed : null,
        ]}
      >
        <Text
          style={[
            styles.resetButtonText,
            isDefaultSplit ? styles.resetButtonTextDisabled : null,
          ]}
        >
          Reset to 50 / 20 / 20 / 10
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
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

