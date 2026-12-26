import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  borderWidth,
  palette,
  radii,
  spacing,
  tabularNums,
  touchTarget,
  typography,
} from '@/constants/theme';
import { BUCKET_ORDER, type PercentageValidation, type SubPotSummary } from '@/services/budgetService';
import type { BudgetSplitResult } from '@/services/budgetSplitResolver';
import type { BudgetBucket, IncomeEntry, IncomeType, Pence, SubPot } from '@/types';

const BUCKET_META: Record<BudgetBucket, { label: string; description: string }> = {
  needs: { label: 'Needs', description: 'Essentials, bills and groceries' },
  wants: { label: 'Wants', description: 'Dining, leisure and extras' },
  savings: { label: 'Savings', description: 'Emergency fund and goals' },
  debt: { label: 'Debt', description: 'Repayments above minimums' },
};

export interface IncomeFormState {
  editingId: string | null;
  requestId: string | null;
  label: string;
  type: IncomeType;
  amountInput: string;
  error: string | null;
}

export interface SubPotFormState {
  bucket: BudgetBucket;
  editingId: string | null;
  name: string;
  amountInput: string;
  error: string | null;
}

export interface BudgetManagementViewProps {
  monthLabel?: string;
  onPreviousMonth?: () => void;
  onNextMonth?: () => void;
  totalIncome: Pence;
  incomeExceedsMax: boolean;
  incomeEntries: readonly IncomeEntry[];
  incomeForm: IncomeFormState | null;
  onStartAddIncome: () => void;
  onStartEditIncome: (entry: IncomeEntry) => void;
  onUpdateIncomeForm: (patch: Partial<IncomeFormState>) => void;
  onSaveIncomeForm: () => void;
  onCancelIncomeForm: () => void;
  onDeleteIncome: (entry: IncomeEntry) => void;

  splitResult: BudgetSplitResult;
  isEditingSplit: boolean;
  percentageInputs: Record<BudgetBucket, string>;
  percentageValidation: PercentageValidation;
  onStartEditSplit: () => void;
  onChangePercentage: (bucket: BudgetBucket, value: string) => void;
  onSaveSplit: () => void;
  onCancelSplit: () => void;
  onResetSplitDefaults: () => void;

  subPotsByBucket: Record<BudgetBucket, readonly SubPot[]>;
  subPotSummaries: Record<BudgetBucket, SubPotSummary>;
  subPotForm: SubPotFormState | null;
  onStartAddSubPot: (bucket: BudgetBucket) => void;
  onStartEditSubPot: (pot: SubPot) => void;
  onUpdateSubPotForm: (patch: Partial<SubPotFormState>) => void;
  onSaveSubPotForm: () => void;
  onCancelSubPotForm: () => void;
  onDeleteSubPot: (pot: SubPot) => void;

  formatGbp: (pence: Pence) => string;
}

export function BudgetManagementView({
  monthLabel,
  onPreviousMonth,
  onNextMonth,
  totalIncome,
  incomeExceedsMax,
  incomeEntries,
  incomeForm,
  onStartAddIncome,
  onStartEditIncome,
  onUpdateIncomeForm,
  onSaveIncomeForm,
  onCancelIncomeForm,
  onDeleteIncome,
  splitResult,
  isEditingSplit,
  percentageInputs,
  percentageValidation,
  onStartEditSplit,
  onChangePercentage,
  onSaveSplit,
  onCancelSplit,
  onResetSplitDefaults,
  subPotsByBucket,
  subPotSummaries,
  subPotForm,
  onStartAddSubPot,
  onStartEditSubPot,
  onUpdateSubPotForm,
  onSaveSubPotForm,
  onCancelSubPotForm,
  onDeleteSubPot,
  formatGbp,
}: BudgetManagementViewProps) {
  const insets = useSafeAreaInsets();
  const totalAllocatedToBuckets = totalIncome;
  const unallocatedIncome = (0) as Pence;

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
      {/* 0. Month navigation */}
      {monthLabel ? (
        <View style={styles.monthRow}>
          <Pressable
            onPress={onPreviousMonth}
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            style={styles.monthButton}
          >
            <Text style={styles.monthButtonText}>Previous</Text>
          </Pressable>
          <Text style={styles.monthLabel}>{monthLabel}</Text>
          <Pressable
            onPress={onNextMonth}
            accessibilityRole="button"
            accessibilityLabel="Next month"
            style={styles.monthButton}
          >
            <Text style={styles.monthButtonText}>Next</Text>
          </Pressable>
        </View>
      ) : null}

      {/* 1. Overview */}
      <View style={styles.overviewCard}>
        <Text style={styles.overviewEyebrow}>Monthly planned income</Text>
        <Text style={[styles.overviewAmount, tabularNums]}>{formatGbp(totalIncome)}</Text>
        {incomeExceedsMax ? (
          <Text style={styles.errorText} accessibilityRole="alert">
            Combined income exceeds the maximum supported value.
          </Text>
        ) : null}

        <View style={styles.overviewGrid}>
          <View style={styles.overviewStat}>
            <Text style={styles.statLabel}>Allocated</Text>
            <Text style={[styles.statValue, tabularNums]}>
              {formatGbp(totalAllocatedToBuckets)}
            </Text>
          </View>
          <View style={styles.overviewStat}>
            <Text style={styles.statLabel}>Unallocated</Text>
            <Text style={[styles.statValue, tabularNums]}>{formatGbp(unallocatedIncome)}</Text>
          </View>
        </View>
        <Text style={styles.noteText}>
          Planned figures only. Actual spending is not tracked yet.
        </Text>
      </View>

      {/* 2. Income Management */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            Income
          </Text>
          {!incomeForm ? (
            <Pressable
              onPress={onStartAddIncome}
              accessibilityRole="button"
              accessibilityLabel="Add income entry"
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed ? styles.secondaryButtonPressed : null,
              ]}
            >
              <Text style={styles.secondaryButtonText}>Add income</Text>
            </Pressable>
          ) : null}
        </View>

        {incomeForm ? (
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>
              {incomeForm.editingId ? 'Edit income' : 'New income'}
            </Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Label</Text>
              <TextInput
                value={incomeForm.label}
                onChangeText={(label) => onUpdateIncomeForm({ label, error: null })}
                placeholder="e.g. Main salary"
                placeholderTextColor={palette.textSecondary}
                style={styles.textInput}
                accessibilityLabel="Income label"
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Type</Text>
              <View style={styles.segmentRow}>
                {(['salary', 'one_off'] as const).map((type) => {
                  const selected = incomeForm.type === type;
                  return (
                    <Pressable
                      key={type}
                      onPress={() => onUpdateIncomeForm({ type })}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      accessibilityLabel={type === 'salary' ? 'Regular salary' : 'One-off income'}
                      style={[
                        styles.segmentButton,
                        selected ? styles.segmentButtonSelected : null,
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          selected ? styles.segmentTextSelected : null,
                        ]}
                      >
                        {type === 'salary' ? 'Regular salary' : 'One-off'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Monthly amount (GBP)</Text>
              <View style={styles.currencyRow}>
                <Text style={styles.currencyPrefix}>£</Text>
                <TextInput
                  value={incomeForm.amountInput}
                  onChangeText={(amountInput) => onUpdateIncomeForm({ amountInput, error: null })}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  placeholderTextColor={palette.textSecondary}
                  style={[styles.currencyInput, tabularNums]}
                  accessibilityLabel="Income amount in pounds"
                />
              </View>
            </View>

            {incomeForm.error ? (
              <Text style={styles.errorText} accessibilityRole="alert">
                {incomeForm.error}
              </Text>
            ) : null}

            <View style={styles.formActions}>
              <Pressable
                onPress={onCancelIncomeForm}
                accessibilityRole="button"
                accessibilityLabel="Cancel income edit"
                style={({ pressed }) => [
                  styles.ghostButton,
                  pressed ? styles.secondaryButtonPressed : null,
                ]}
              >
                <Text style={styles.ghostButtonText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={onSaveIncomeForm}
                accessibilityRole="button"
                accessibilityLabel="Save income entry"
                style={({ pressed }) => [
                  styles.primaryButton,
                  pressed ? styles.primaryButtonPressed : null,
                ]}
              >
                <Text style={styles.primaryButtonText}>Save</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {incomeEntries.length === 0 && !incomeForm ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No income added yet</Text>
            <Text style={styles.emptyText}>
              Add your regular salary or one-off income to calculate your monthly budget.
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {incomeEntries.map((entry) => (
              <View key={entry.id} style={styles.rowCard}>
                <View style={styles.rowMain}>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>{entry.label}</Text>
                    <Text style={styles.rowMeta}>
                      {entry.type === 'salary' ? 'Regular salary' : 'One-off'}
                    </Text>
                  </View>
                  <Text style={[styles.rowAmount, tabularNums]}>{formatGbp(entry.amount)}</Text>
                </View>
                <View style={styles.rowActions}>
                  <Pressable
                    onPress={() => onStartEditIncome(entry)}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${entry.label}`}
                    hitSlop={8}
                    style={styles.linkAction}
                  >
                    <Text style={styles.linkActionText}>Edit</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => onDeleteIncome(entry)}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${entry.label}`}
                    hitSlop={8}
                    style={styles.linkAction}
                  >
                    <Text style={styles.dangerActionText}>Remove</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* 3. Bucket Allocations */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            Allocations
          </Text>
          {!isEditingSplit ? (
            <Pressable
              onPress={onStartEditSplit}
              accessibilityRole="button"
              accessibilityLabel="Edit bucket percentages"
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed ? styles.secondaryButtonPressed : null,
              ]}
            >
              <Text style={styles.secondaryButtonText}>Edit split</Text>
            </Pressable>
          ) : null}
        </View>

        {isEditingSplit ? (
          <View style={styles.formCard}>
            <View style={styles.splitHeader}>
              <Text style={styles.formTitle}>Edit percentages</Text>
              <View
                style={[
                  styles.badge,
                  percentageValidation.total === 100 && !percentageValidation.totalError
                    ? styles.badgeSuccess
                    : styles.badgeDanger,
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    tabularNums,
                    percentageValidation.total === 100 && !percentageValidation.totalError
                      ? styles.badgeTextSuccess
                      : styles.badgeTextDanger,
                  ]}
                >
                  {percentageValidation.remaining === 0
                    ? 'Total: 100%'
                    : `${percentageValidation.remaining > 0 ? '+' : ''}${percentageValidation.remaining}% remaining`}
                </Text>
              </View>
            </View>

            <View style={styles.percentGrid}>
              {BUCKET_ORDER.map((bucket) => {
                const fieldError = percentageValidation.fieldErrors[bucket];
                return (
                  <View key={bucket} style={styles.percentField}>
                    <Text style={styles.label}>{BUCKET_META[bucket].label}</Text>
                    <View
                      style={[
                        styles.percentInputRow,
                        fieldError ? styles.inputError : null,
                      ]}
                    >
                      <TextInput
                        value={percentageInputs[bucket]}
                        onChangeText={(value) => onChangePercentage(bucket, value)}
                        keyboardType="number-pad"
                        maxLength={3}
                        style={[styles.percentInput, tabularNums]}
                        accessibilityLabel={`${BUCKET_META[bucket].label} percentage`}
                      />
                      <Text style={styles.percentSuffix}>%</Text>
                    </View>
                    {fieldError ? (
                      <Text style={styles.errorText} accessibilityRole="alert">
                        {fieldError}
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </View>

            {percentageValidation.totalError ? (
              <Text style={styles.errorText} accessibilityRole="alert">
                {percentageValidation.totalError}
              </Text>
            ) : null}

            <View style={styles.formActions}>
              <Pressable
                onPress={onResetSplitDefaults}
                accessibilityRole="button"
                accessibilityLabel="Reset percentages to 50, 20, 20, 10"
                style={styles.linkAction}
              >
                <Text style={styles.linkActionText}>Reset 50/20/20/10</Text>
              </Pressable>
              <View style={styles.formRightActions}>
                <Pressable
                  onPress={onCancelSplit}
                  accessibilityRole="button"
                  accessibilityLabel="Cancel split changes"
                  style={({ pressed }) => [
                    styles.ghostButton,
                    pressed ? styles.secondaryButtonPressed : null,
                  ]}
                >
                  <Text style={styles.ghostButtonText}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={onSaveSplit}
                  disabled={
                    percentageValidation.parsed === null ||
                    percentageValidation.totalError !== null
                  }
                  accessibilityRole="button"
                  accessibilityLabel="Save split percentages"
                  accessibilityState={{
                    disabled:
                      percentageValidation.parsed === null ||
                      percentageValidation.totalError !== null,
                  }}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    percentageValidation.parsed === null || percentageValidation.totalError !== null
                      ? styles.primaryButtonDisabled
                      : null,
                    pressed ? styles.primaryButtonPressed : null,
                  ]}
                >
                  <Text style={styles.primaryButtonText}>Save</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}

        <View style={styles.list}>
          {BUCKET_ORDER.map((bucket) => {
            const allocation = splitResult.buckets[bucket];
            const meta = BUCKET_META[bucket];
            const pots = subPotsByBucket[bucket];
            const summary = subPotSummaries[bucket];
            const isAddingHere = subPotForm?.bucket === bucket;

            return (
              <View key={bucket} style={styles.bucketCard}>
                <View style={styles.rowMain}>
                  <View style={styles.rowText}>
                    <View style={styles.bucketTitleRow}>
                      <Text style={styles.bucketTitle}>{meta.label}</Text>
                      <View style={styles.badge}>
                        <Text style={[styles.badgeText, tabularNums]}>
                          {allocation.percentage}%
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.rowMeta}>{meta.description}</Text>
                  </View>
                  <View style={styles.bucketAmountCol}>
                    <Text style={styles.plannedLabel}>Planned</Text>
                    <Text style={[styles.bucketAmount, tabularNums]}>
                      {formatGbp(allocation.amount)}
                    </Text>
                  </View>
                </View>

                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${Math.round(summary.ratio * 100)}%` },
                      summary.isOverAllocated ? styles.progressFillDanger : null,
                    ]}
                  />
                </View>

                <View style={styles.subPotMetaRow}>
                  <Text style={[styles.rowMeta, tabularNums]}>
                    Sub-pots planned: {formatGbp(summary.allocated)}
                  </Text>
                  <Text
                    style={[
                      styles.rowMeta,
                      tabularNums,
                      summary.isOverAllocated ? styles.dangerText : null,
                    ]}
                  >
                    {summary.isOverAllocated
                      ? `Over by ${formatGbp(Math.abs(summary.remaining) as Pence)}`
                      : `${formatGbp(summary.remaining)} remaining`}
                  </Text>
                </View>

                {pots.length > 0 ? (
                  <View style={styles.subPotList}>
                    {pots.map((pot) => (
                      <View key={pot.id} style={styles.subPotRow}>
                        <View style={styles.rowText}>
                          <Text style={styles.subPotName}>{pot.name}</Text>
                          {pot.transactionCount > 0 ? (
                            <Text style={styles.rowMeta}>
                              {pot.transactionCount} linked transaction(s)
                            </Text>
                          ) : null}
                        </View>
                        <Text style={[styles.subPotAmount, tabularNums]}>
                          {formatGbp(pot.plannedAmount)}
                        </Text>
                        <View style={styles.subPotActions}>
                          <Pressable
                            onPress={() => onStartEditSubPot(pot)}
                            accessibilityRole="button"
                            accessibilityLabel={`Edit ${pot.name}`}
                            hitSlop={8}
                          >
                            <Text style={styles.linkActionText}>Edit</Text>
                          </Pressable>
                          <Pressable
                            onPress={() => onDeleteSubPot(pot)}
                            accessibilityRole="button"
                            accessibilityLabel={`Delete ${pot.name}`}
                            hitSlop={8}
                          >
                            <Text style={styles.dangerActionText}>Delete</Text>
                          </Pressable>
                        </View>
                      </View>
                    ))}
                  </View>
                ) : null}

                {isAddingHere && subPotForm ? (
                  <View style={styles.inlineForm}>
                    <View style={styles.fieldGroup}>
                      <Text style={styles.label}>Sub-pot name</Text>
                      <TextInput
                        value={subPotForm.name}
                        onChangeText={(name) => onUpdateSubPotForm({ name, error: null })}
                        placeholder="e.g. Rent"
                        placeholderTextColor={palette.textSecondary}
                        style={styles.textInput}
                        accessibilityLabel="Sub-pot name"
                      />
                    </View>
                    <View style={styles.fieldGroup}>
                      <Text style={styles.label}>Planned amount (GBP)</Text>
                      <View style={styles.currencyRow}>
                        <Text style={styles.currencyPrefix}>£</Text>
                        <TextInput
                          value={subPotForm.amountInput}
                          onChangeText={(amountInput) =>
                            onUpdateSubPotForm({ amountInput, error: null })
                          }
                          keyboardType="decimal-pad"
                          placeholder="0.00"
                          placeholderTextColor={palette.textSecondary}
                          style={[styles.currencyInput, tabularNums]}
                          accessibilityLabel="Sub-pot planned amount in pounds"
                        />
                      </View>
                    </View>
                    {subPotForm.error ? (
                      <Text style={styles.errorText} accessibilityRole="alert">
                        {subPotForm.error}
                      </Text>
                    ) : null}
                    <View style={styles.formActions}>
                      <Pressable
                        onPress={onCancelSubPotForm}
                        accessibilityRole="button"
                        accessibilityLabel="Cancel sub-pot edit"
                        style={styles.ghostButton}
                      >
                        <Text style={styles.ghostButtonText}>Cancel</Text>
                      </Pressable>
                      <Pressable
                        onPress={onSaveSubPotForm}
                        accessibilityRole="button"
                        accessibilityLabel="Save sub-pot"
                        style={styles.primaryButton}
                      >
                        <Text style={styles.primaryButtonText}>Save</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <Pressable
                    onPress={() => onStartAddSubPot(bucket)}
                    accessibilityRole="button"
                    accessibilityLabel={`Add sub-pot to ${meta.label}`}
                    style={({ pressed }) => [
                      styles.addSubPotButton,
                      pressed ? styles.secondaryButtonPressed : null,
                    ]}
                  >
                    <Text style={styles.secondaryButtonText}>+ Add sub-pot</Text>
                  </Pressable>
                )}
              </View>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  monthButton: {
    minHeight: touchTarget.ios,
    justifyContent: 'center',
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
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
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
    flexDirection: 'row',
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    ...typography.body,
    fontWeight: '600',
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
    flexDirection: 'row',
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
    fontWeight: '600',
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
    flexDirection: 'row',
    alignItems: 'center',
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
    flexDirection: 'row',
    gap: spacing.sm,
  },
  segmentButton: {
    flex: 1,
    minHeight: touchTarget.ios,
    borderRadius: radii.button,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    backgroundColor: palette.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  formRightActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  splitHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  percentGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  percentField: {
    width: '47%',
    gap: spacing.xs,
  },
  percentInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  bucketTitle: {
    ...typography.sectionTitle,
    color: palette.textPrimary,
  },
  bucketAmountCol: {
    alignItems: 'flex-end',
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
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: palette.primary,
  },
  progressFillDanger: {
    backgroundColor: palette.danger,
  },
  subPotMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  subPotList: {
    borderTopWidth: borderWidth.default,
    borderTopColor: palette.border,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  subPotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  subPotName: {
    ...typography.body,
    color: palette.textPrimary,
  },
  subPotAmount: {
    ...typography.body,
    fontWeight: '600',
    color: palette.textPrimary,
  },
  subPotActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  inlineForm: {
    borderTopWidth: borderWidth.default,
    borderTopColor: palette.border,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  addSubPotButton: {
    alignSelf: 'flex-start',
    borderRadius: radii.button,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: touchTarget.ios,
    justifyContent: 'center',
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryButtonPressed: {
    backgroundColor: palette.primaryPressed,
  },
  primaryButtonDisabled: {
    opacity: 0.45,
  },
  primaryButtonText: {
    ...typography.label,
    fontWeight: '600',
    color: palette.surface,
  },
  secondaryButton: {
    backgroundColor: palette.surface,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.button,
    minHeight: touchTarget.ios,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  ghostButtonText: {
    ...typography.label,
    color: palette.textSecondary,
  },
  linkAction: {
    minHeight: 32,
    justifyContent: 'center',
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

