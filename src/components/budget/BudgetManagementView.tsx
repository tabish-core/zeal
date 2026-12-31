import { Pressable, ScrollView, Text, View } from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { BudgetManagementViewProps } from '@/types/budgetManagement.types';
import { spacing, tabularNums } from '@/constants/theme';
import type { Pence } from '@/types/budget.types';

import { BudgetAllocationsSection } from './BudgetAllocationsSection';
import { BudgetIncomeSection } from './BudgetIncomeSection';
import { styles } from './BudgetManagementView.styles';

export function BudgetManagementView({
  monthLabel,
  saving,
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
          <Pressable accessibilityState={{ disabled: saving }} disabled={saving}
            onPress={onPreviousMonth}
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            style={styles.monthButton}
          >
            <Text style={styles.monthButtonText}>Previous</Text>
          </Pressable>
          <Text style={styles.monthLabel}>{monthLabel}</Text>
          <Pressable accessibilityState={{ disabled: saving }} disabled={saving}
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

      <BudgetIncomeSection saving={saving} incomeEntries={incomeEntries} incomeForm={incomeForm} onStartAddIncome={onStartAddIncome} onStartEditIncome={onStartEditIncome} onUpdateIncomeForm={onUpdateIncomeForm} onSaveIncomeForm={onSaveIncomeForm} onCancelIncomeForm={onCancelIncomeForm} onDeleteIncome={onDeleteIncome} formatGbp={formatGbp} />

      <BudgetAllocationsSection saving={saving} splitResult={splitResult} isEditingSplit={isEditingSplit} percentageInputs={percentageInputs} percentageValidation={percentageValidation} onStartEditSplit={onStartEditSplit} onChangePercentage={onChangePercentage} onSaveSplit={onSaveSplit} onCancelSplit={onCancelSplit} onResetSplitDefaults={onResetSplitDefaults} subPotsByBucket={subPotsByBucket} subPotSummaries={subPotSummaries} subPotForm={subPotForm} onStartAddSubPot={onStartAddSubPot} onStartEditSubPot={onStartEditSubPot} onUpdateSubPotForm={onUpdateSubPotForm} onSaveSubPotForm={onSaveSubPotForm} onCancelSubPotForm={onCancelSubPotForm} onDeleteSubPot={onDeleteSubPot} formatGbp={formatGbp} />

    </ScrollView>
  );
}
