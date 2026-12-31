import { useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  KeyboardController,
  KeyboardStickyView,
} from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';
import { BUCKET_ORDER } from '@/services/budgetService';
import { formatPenceInput, parseSignedGbpToPence } from '@/services/moneyFormat';
import { calendarDateMonth } from '@/services/date';
import type { BudgetBucket, ISODate, SubPot } from '@/types';
import type { CreateTransactionInput, TransactionItem } from '@/services/transactionsApi';

interface Props {
  visible: boolean;
  saving: boolean;
  mode: 'create' | 'edit';
  subPots: readonly SubPot[];
  dateInput: string;
  onDateChange: (value: string) => void;
  initial: TransactionItem | null;
  onClose: () => void;
  onDelete?: () => Promise<void>;
  onSubmit: (input: CreateTransactionInput) => Promise<void>;
}

export function TransactionEntryModal(props: Props) {
  const { visible, initial } = props;

  const closeWithKeyboardDismissed = () => {
    if (props.saving) return;
    void KeyboardController.dismiss();
    props.onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={closeWithKeyboardDismissed}>
      <View style={styles.backdropContainer}>
        <Pressable
          style={styles.backdrop}
          onPress={() => void KeyboardController.dismiss()}
          accessibilityLabel="Dismiss keyboard"
          accessibilityRole="button"
        />
        <KeyboardStickyView style={styles.sheet}>
          {visible ? (
            <TransactionEntryForm
              key={initial?.id ?? 'create'}
              {...props}
              onClose={closeWithKeyboardDismissed}
            />
          ) : null}
        </KeyboardStickyView>
      </View>
    </Modal>
  );
}

function TransactionEntryForm({ saving: submitting, mode, subPots, initial, dateInput, onDateChange, onClose, onDelete, onSubmit }: Props) {
  const insets = useSafeAreaInsets();
  const descriptionRef = useRef<ComponentRef<typeof TextInput>>(null);
  const amountRef = useRef<ComponentRef<typeof TextInput>>(null);
  const dateRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [description, setDescription] = useState(initial?.description ?? '');
  const [amountInput, setAmountInput] = useState(initial ? formatPenceInput(initial.amountPence) : '');
  const [bucket, setBucket] = useState<BudgetBucket | null>(initial?.bucket ?? null);
  const [selectedPot, setSelectedPot] = useState(() =>
    initial?.subPotId ? { id: initial.subPotId, month: calendarDateMonth(initial.transactionDate) } : null,
  );
  const transactionMonth = calendarDateMonth(dateInput);
  const subPotId = selectedPot?.month === transactionMonth ? selectedPot?.id ?? null : null;
  const [error, setError] = useState<string | null>(null);

  const availableSubPots = subPots.filter((pot) => pot.bucket === bucket);

  const handleSubmit = async () => {
    if (submitting) return;
    const trimmedDescription = description.trim();
    if (!trimmedDescription) {
      setError('Enter a description.');
      return;
    }
    const { pence, error: amountError } = parseSignedGbpToPence(amountInput);
    if (amountError || pence === null || pence === 0) {
      setError(amountError ?? 'Enter a non-zero amount.');
      return;
    }
    if (!transactionMonth) {
      setError('Enter a date as YYYY-MM-DD.');
      return;
    }
    setError(null);
    try {
      await onSubmit({
        description: trimmedDescription,
        amountPence: pence,
        transactionDate: dateInput as ISODate,
        bucket,
        subPotId: subPotId === initial?.subPotId ? undefined : subPotId,
      });
      void KeyboardController.dismiss();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save transaction.');
    }
  };

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { paddingBottom: spacing.lg + insets.bottom }]}
    >
      <Text style={styles.title}>{mode === 'create' ? 'New transaction' : 'Edit transaction'}</Text>
      <View style={styles.field}>
        <Text style={styles.label}>Description</Text>
        <TextInput editable={!submitting}
          ref={descriptionRef}
          value={description}
          onChangeText={setDescription}
          style={styles.input}
          placeholder="e.g. Groceries"
          accessibilityLabel="Description"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => amountRef.current?.focus()}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Amount (GBP)</Text>
        <TextInput editable={!submitting}
          ref={amountRef}
          value={amountInput}
          onChangeText={setAmountInput}
          style={styles.input}
          keyboardType="decimal-pad"
          placeholder="0.00"
          accessibilityLabel="Amount in GBP"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => dateRef.current?.focus()}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
        <TextInput editable={!submitting}
          ref={dateRef}
          value={dateInput}
          onChangeText={onDateChange}
          style={styles.input}
          placeholder="2026-12-24"
          accessibilityLabel="Transaction date"
          returnKeyType="done"
          onSubmitEditing={() => void handleSubmit()}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Bucket</Text>
        <View style={styles.chips}>
          <Pressable
            onPress={() => { setBucket(null); setSelectedPot(null); }}
            style={[styles.chip, bucket === null ? styles.chipSelected : null]}
            accessibilityRole="button"
            accessibilityState={{ selected: bucket === null }}
          >
            <Text style={styles.chipText}>Unassigned</Text>
          </Pressable>
          {BUCKET_ORDER.map((item) => (
            <Pressable
              key={item}
              onPress={() => {
                if (item !== bucket) {
                  setBucket(item);
                  setSelectedPot(null);
                }
              }}
              style={[styles.chip, bucket === item ? styles.chipSelected : null]}
              accessibilityRole="button"
              accessibilityState={{ selected: bucket === item }}
            >
              <Text style={styles.chipText}>{item}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {availableSubPots.length > 0 || subPotId !== null ? (
        <View style={styles.field}>
          <Text style={styles.label}>Sub-pot</Text>
          <View style={styles.chips}>
            <Pressable
              onPress={() => setSelectedPot(null)}
              style={[styles.chip, subPotId === null ? styles.chipSelected : null]}
              accessibilityRole="button"
              accessibilityState={{ selected: subPotId === null }}
            >
              <Text style={styles.chipText}>None</Text>
            </Pressable>
            {availableSubPots.map((pot) => (
              <Pressable
                key={pot.id}
                onPress={() => setSelectedPot({ id: pot.id, month: transactionMonth })}
                style={[styles.chip, subPotId === pot.id ? styles.chipSelected : null]}
                accessibilityRole="button"
                accessibilityState={{ selected: subPotId === pot.id }}
              >
                <Text style={styles.chipText}>{pot.name}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.actions}>
        {mode === 'edit' && onDelete ? (
          <Pressable
            disabled={submitting}
            accessibilityState={{ disabled: submitting }}
            onPress={() => {
              Alert.alert('Delete transaction', 'Delete this transaction?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => void (async () => {
                  try { await onDelete(); onClose(); } catch (err) { setError(err instanceof Error ? err.message : 'Could not delete.'); }
                })() },
              ]);
            }}
            style={styles.danger}
            accessibilityRole="button"
            accessibilityLabel="Delete transaction"
          >
            <Text style={styles.dangerText}>Delete</Text>
          </Pressable>
        ) : null}
        <Pressable disabled={submitting} accessibilityState={{ disabled: submitting }} onPress={onClose} style={styles.ghost} accessibilityRole="button" accessibilityLabel="Cancel">
          <Text style={styles.ghostText}>Cancel</Text>
        </Pressable>
        <Pressable
          onPress={() => void handleSubmit()}
          disabled={submitting}
          style={styles.primary}
          accessibilityRole="button"
          accessibilityLabel="Save transaction"
          accessibilityState={{ disabled: submitting }}
        >
          <Text style={styles.primaryText}>{submitting ? 'Saving…' : 'Save'}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  backdropContainer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill },
  sheet: { backgroundColor: palette.surface, borderTopLeftRadius: radii.card, borderTopRightRadius: radii.card, maxHeight: '90%' },
  content: { padding: spacing.lg, gap: spacing.md },
  title: { ...typography.sectionTitle, color: palette.textPrimary },
  field: { gap: spacing.xs },
  label: { ...typography.label, color: palette.textPrimary },
  input: { backgroundColor: palette.surfaceSubtle, borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.input, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minHeight: touchTarget.ios, color: palette.textPrimary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.button, borderWidth: borderWidth.default, borderColor: palette.border, backgroundColor: palette.surfaceSubtle },
  chipSelected: { borderColor: palette.primary, backgroundColor: palette.surface },
  chipText: { ...typography.label, color: palette.textPrimary, textTransform: 'capitalize' },
  error: { ...typography.caption, color: palette.danger },
  actions: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm, marginTop: spacing.sm },
  ghost: { minHeight: touchTarget.ios, justifyContent: 'center', paddingHorizontal: spacing.md },
  ghostText: { ...typography.label, color: palette.textSecondary },
  primary: { minHeight: touchTarget.ios, justifyContent: 'center', paddingHorizontal: spacing.lg, backgroundColor: palette.primary, borderRadius: radii.button },
  primaryText: { ...typography.label, color: palette.surface, fontWeight: '600' },
  danger: { minHeight: touchTarget.ios, justifyContent: 'center', paddingHorizontal: spacing.md, borderWidth: borderWidth.default, borderColor: palette.danger, borderRadius: radii.button },
  dangerText: { ...typography.label, color: palette.danger, fontWeight: '600' },
});
