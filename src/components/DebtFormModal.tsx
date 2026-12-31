import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';
import { parseGbpToPence } from '@/services/moneyFormat';
import type { Debt, DebtInput } from '@/services/debtsApi';

interface DebtFormModalProps {
  readonly debt?: Debt;
  readonly saving: boolean;
  readonly error?: string | null;
  readonly onClose: () => void;
  readonly onSubmit: (input: DebtInput) => Promise<void>;
}

export function DebtFormModal({ debt, saving, error, onClose, onSubmit }: DebtFormModalProps) {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState(debt?.name ?? '');
  const [amount, setAmount] = useState(debt ? `${Math.floor(debt.originalAmountPence / 100)}.${String(debt.originalAmountPence % 100).padStart(2, '0')}` : '');
  const [dueDate, setDueDate] = useState(debt?.dueDate ?? '');
  const [notes, setNotes] = useState(debt?.notes ?? '');
  const [validationError, setValidationError] = useState<string | null>(null);

  const submit = async () => {
    const parsedAmount = parseGbpToPence(amount);
    if (!name.trim() || name.trim().length > 120) return setValidationError('Enter a name up to 120 characters.');
    if (!parsedAmount.pence || parsedAmount.pence <= 0) return setValidationError(parsedAmount.error ?? 'Enter an amount greater than £0.00.');
    if (dueDate) {
      const [year, month, day] = dueDate.split('-').map(Number);
      const date = new Date(Date.UTC(year, month - 1, day));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
        return setValidationError('Enter a valid due date as YYYY-MM-DD or leave it blank.');
      }
    }
    if (notes.length > 1000) return setValidationError('Notes must be 1,000 characters or fewer.');
    setValidationError(null);
    await onSubmit({ name: name.trim(), originalAmountPence: parsedAmount.pence, dueDate: dueDate || null, notes: notes.trim() || null });
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.backdrop, { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles.panel}>
          <Text accessibilityRole="header" style={styles.title}>{debt ? 'Edit debt' : 'Add a debt'}</Text>
          <Text style={styles.label}>Name or creditor</Text>
          <TextInput accessibilityLabel="Debt name or creditor" value={name} onChangeText={setName} maxLength={120} style={styles.input} />
          <Text style={styles.label}>Original amount in GBP</Text>
          <TextInput accessibilityLabel="Original debt amount in pounds" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" style={styles.input} />
          <Text style={styles.label}>Due date (optional)</Text>
          <TextInput accessibilityLabel="Optional due date, year month day" value={dueDate} onChangeText={setDueDate} placeholder="YYYY-MM-DD" style={styles.input} />
          <Text style={styles.label}>Notes (optional)</Text>
          <TextInput accessibilityLabel="Optional debt notes" value={notes} onChangeText={setNotes} multiline maxLength={1000} textAlignVertical="top" style={[styles.input, styles.notes]} />
          {validationError || error ? <Text accessibilityRole="alert" style={styles.error}>{validationError ?? error}</Text> : null}
          <View style={styles.actions}>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Cancel debt form" style={styles.secondary}><Text style={styles.secondaryText}>Cancel</Text></Pressable>
            <Pressable onPress={() => void submit()} disabled={saving} accessibilityRole="button" accessibilityLabel={debt ? 'Save debt changes' : 'Create debt'} accessibilityState={{ disabled: saving }} style={[styles.primary, saving ? styles.disabled : null]}><Text style={styles.primaryText}>{saving ? 'Saving…' : debt ? 'Save changes' : 'Create debt'}</Text></Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', backgroundColor: '#14212B66', paddingHorizontal: spacing.lg },
  panel: { width: '100%', maxWidth: 520, alignSelf: 'center', maxHeight: '100%', backgroundColor: palette.surface, borderRadius: radii.sheet, padding: spacing.xl, gap: spacing.sm },
  title: { ...typography.screenTitle, color: palette.textPrimary, marginBottom: spacing.sm },
  label: { ...typography.label, color: palette.textPrimary },
  input: { minHeight: touchTarget.ios, borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.input, paddingHorizontal: spacing.md, color: palette.textPrimary, backgroundColor: palette.surface },
  notes: { minHeight: 88, paddingVertical: spacing.sm },
  error: { ...typography.label, color: palette.danger },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.md, flexWrap: 'wrap' },
  secondary: { minHeight: touchTarget.ios, justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radii.button, borderWidth: borderWidth.default, borderColor: palette.border },
  secondaryText: { ...typography.label, color: palette.textPrimary },
  primary: { minHeight: touchTarget.ios, justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radii.button, backgroundColor: palette.primary },
  primaryText: { ...typography.label, color: palette.surface },
  disabled: { opacity: 0.6 },
});
