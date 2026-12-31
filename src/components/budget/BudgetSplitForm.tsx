import { Pressable, Text, TextInput, View } from 'react-native';

import type { BudgetManagementViewProps } from '@/types/budgetManagement.types';
import { tabularNums } from '@/constants/theme';
import { BUCKET_ORDER } from '@/constants/budget';
import { BUCKET_META } from '@/constants/budgetBuckets';

import { styles } from './BudgetManagementView.styles';

type Props = Pick<BudgetManagementViewProps, 'saving' | 'percentageInputs' | 'percentageValidation' | 'onChangePercentage' | 'onSaveSplit' | 'onCancelSplit' | 'onResetSplitDefaults'>;

export function BudgetSplitForm({ saving, percentageInputs, percentageValidation, onChangePercentage, onSaveSplit, onCancelSplit, onResetSplitDefaults }: Props) {
  return (<View style={styles.formCard}>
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
              <TextInput editable={!saving}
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
      <Pressable accessibilityState={{ disabled: saving }} disabled={saving}
        onPress={onResetSplitDefaults}
        accessibilityRole="button"
        accessibilityLabel="Reset percentages to 50, 20, 20, 10"
        style={styles.linkAction}
      >
        <Text style={styles.linkActionText}>Reset 50/20/20/10</Text>
      </Pressable>
      <View style={styles.formRightActions}>
        <Pressable accessibilityState={{ disabled: saving }} disabled={saving}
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
            saving || percentageValidation.parsed === null ||
            percentageValidation.totalError !== null
          }
          accessibilityRole="button"
          accessibilityLabel="Save split percentages"
          accessibilityState={{
            disabled:
              saving || percentageValidation.parsed === null ||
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
          <Text style={styles.primaryButtonText}>{saving ? 'Saving...' : 'Save'}</Text>
        </Pressable>
      </View>
    </View>
  </View>);
}
