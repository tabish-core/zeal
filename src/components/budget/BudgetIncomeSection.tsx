import { Pressable, Text, TextInput, View } from 'react-native';

import type { BudgetManagementViewProps } from '@/types/budgetManagement.types';
import { palette, tabularNums } from '@/constants/theme';

import { styles } from './BudgetManagementView.styles';

type Props = Pick<BudgetManagementViewProps, 'saving' | 'incomeEntries' | 'incomeForm' | 'onStartAddIncome' | 'onStartEditIncome' | 'onUpdateIncomeForm' | 'onSaveIncomeForm' | 'onCancelIncomeForm' | 'onDeleteIncome' | 'formatGbp'>;

export function BudgetIncomeSection({ saving, incomeEntries, incomeForm, onStartAddIncome, onStartEditIncome, onUpdateIncomeForm, onSaveIncomeForm, onCancelIncomeForm, onDeleteIncome, formatGbp }: Props) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          Income
        </Text>
        {!incomeForm ? (
          <Pressable accessibilityState={{ disabled: saving }} disabled={saving}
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
            <TextInput editable={!saving}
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
                  <Pressable disabled={saving}
                    key={type}
                    onPress={() => onUpdateIncomeForm({ type })}
                    accessibilityRole="radio"
                    accessibilityState={{ selected, disabled: saving }}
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
              <TextInput editable={!saving}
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
            <Pressable accessibilityState={{ disabled: saving }} disabled={saving}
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
            <Pressable accessibilityState={{ disabled: saving }} disabled={saving}
              onPress={onSaveIncomeForm}
              accessibilityRole="button"
              accessibilityLabel="Save income entry"
              style={({ pressed }) => [
                styles.primaryButton,
                pressed ? styles.primaryButtonPressed : null,
              ]}
            >
              <Text style={styles.primaryButtonText}>{saving ? 'Saving...' : 'Save'}</Text>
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
                <Pressable accessibilityState={{ disabled: saving }} disabled={saving}
                  onPress={() => onStartEditIncome(entry)}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${entry.label}`}
                  hitSlop={8}
                  style={styles.linkAction}
                >
                  <Text style={styles.linkActionText}>Edit</Text>
                </Pressable>
                <Pressable accessibilityState={{ disabled: saving }} disabled={saving}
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
  );
}
