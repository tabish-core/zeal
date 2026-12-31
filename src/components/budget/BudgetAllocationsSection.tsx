import { Pressable, Text, TextInput, View } from 'react-native';

import { BUCKET_META } from '@/constants/budgetBuckets';
import type { BudgetManagementViewProps } from '@/types/budgetManagement.types';
import { palette, tabularNums } from '@/constants/theme';
import { BUCKET_ORDER } from '@/constants/budget';
import type { Pence } from '@/types/budget.types';

import { BudgetSplitForm } from './BudgetSplitForm';
import { styles } from './BudgetManagementView.styles';

type Props = Pick<BudgetManagementViewProps, 'saving' | 'splitResult' | 'isEditingSplit' | 'percentageInputs' | 'percentageValidation' | 'onStartEditSplit' | 'onChangePercentage' | 'onSaveSplit' | 'onCancelSplit' | 'onResetSplitDefaults' | 'subPotsByBucket' | 'subPotSummaries' | 'subPotForm' | 'onStartAddSubPot' | 'onStartEditSubPot' | 'onUpdateSubPotForm' | 'onSaveSubPotForm' | 'onCancelSubPotForm' | 'onDeleteSubPot' | 'formatGbp'>;

export function BudgetAllocationsSection({ saving, splitResult, isEditingSplit, percentageInputs, percentageValidation, onStartEditSplit, onChangePercentage, onSaveSplit, onCancelSplit, onResetSplitDefaults, subPotsByBucket, subPotSummaries, subPotForm, onStartAddSubPot, onStartEditSubPot, onUpdateSubPotForm, onSaveSubPotForm, onCancelSubPotForm, onDeleteSubPot, formatGbp }: Props) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          Allocations
        </Text>
        {!isEditingSplit ? (
          <Pressable accessibilityState={{ disabled: saving }} disabled={saving}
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

      {isEditingSplit ? <BudgetSplitForm saving={saving} percentageInputs={percentageInputs} percentageValidation={percentageValidation} onChangePercentage={onChangePercentage} onSaveSplit={onSaveSplit} onCancelSplit={onCancelSplit} onResetSplitDefaults={onResetSplitDefaults} /> : null}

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
                        <Pressable accessibilityState={{ disabled: saving }} disabled={saving}
                          onPress={() => onStartEditSubPot(pot)}
                          accessibilityRole="button"
                          accessibilityLabel={`Edit ${pot.name}`}
                          hitSlop={8}
                        >
                          <Text style={styles.linkActionText}>Edit</Text>
                        </Pressable>
                        <Pressable accessibilityState={{ disabled: saving }} disabled={saving}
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
                    <TextInput editable={!saving}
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
                      <TextInput editable={!saving}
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
                    <Pressable accessibilityState={{ disabled: saving }} disabled={saving}
                      onPress={onCancelSubPotForm}
                      accessibilityRole="button"
                      accessibilityLabel="Cancel sub-pot edit"
                      style={styles.ghostButton}
                    >
                      <Text style={styles.ghostButtonText}>Cancel</Text>
                    </Pressable>
                    <Pressable accessibilityState={{ disabled: saving }} disabled={saving}
                      onPress={onSaveSubPotForm}
                      accessibilityRole="button"
                      accessibilityLabel="Save sub-pot"
                      style={styles.primaryButton}
                    >
                      <Text style={styles.primaryButtonText}>{saving ? 'Saving...' : 'Save'}</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Pressable accessibilityState={{ disabled: saving }} disabled={saving}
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
  );
}
