import { useState } from 'react';
import { Modal, Pressable, Text, TextInput, View } from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from '@/constants/theme';
import { parseGbpToPence } from '@/utils/moneyFormat';
import type { Goal, GoalInput } from '@/services/goals/goalsService';

import { styles } from './GoalFormModal.styles';

interface GoalFormModalProps {
  readonly visible: boolean;
  readonly goal?: Goal;
  readonly saving: boolean;
  readonly error?: string | null;
  readonly onClose: () => void;
  readonly onSubmit: (input: GoalInput) => Promise<void>;
}

export function GoalFormModal({ visible, goal, saving, error, onClose, onSubmit }: GoalFormModalProps) {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState(goal?.name ?? '');
  const [amount, setAmount] = useState(goal ? `${Math.floor(goal.targetAmountPence / 100)}.${String(goal.targetAmountPence % 100).padStart(2, '0')}` : '');
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? '');
  const [fieldError, setFieldError] = useState<string | null>(null);

  const submit = async () => {
    const parsed = parseGbpToPence(amount);
    if (!name.trim() || name.trim().length > 80) return setFieldError('Enter a goal name up to 80 characters.');
    if (!parsed.pence || parsed.pence <= 0) return setFieldError(parsed.error ?? 'Enter a target amount greater than £0.00.');
    const [year, month, day] = targetDate.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)
      || date.getUTCFullYear() !== year
      || date.getUTCMonth() !== month - 1
      || date.getUTCDate() !== day) {
      return setFieldError('Enter a valid date as YYYY-MM-DD.');
    }
    setFieldError(null);
    await onSubmit({ name: name.trim(), targetAmountPence: parsed.pence, targetDate });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.backdrop, { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles.panel}>
          <Text accessibilityRole="header" style={styles.title}>{goal ? 'Edit goal' : 'Create a goal'}</Text>
          <Text style={styles.label}>Goal name</Text>
          <TextInput accessibilityLabel="Goal name" value={name} onChangeText={setName} maxLength={80} style={styles.input} />
          <Text style={styles.label}>Target amount in GBP</Text>
          <TextInput accessibilityLabel="Target amount in pounds" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" style={styles.input} />
          <Text style={styles.label}>Target date</Text>
          <TextInput accessibilityLabel="Target date, year month day" value={targetDate} onChangeText={setTargetDate} placeholder="YYYY-MM-DD" style={styles.input} />
          {fieldError || error ? <Text accessibilityRole="alert" style={styles.error}>{fieldError ?? error}</Text> : null}
          <View style={styles.actions}>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Cancel goal form" style={styles.secondary}>
              <Text style={styles.secondaryText}>Cancel</Text>
            </Pressable>
            <Pressable onPress={() => void submit()} disabled={saving} accessibilityRole="button" accessibilityLabel={goal ? 'Save goal changes' : 'Create goal'} accessibilityState={{ disabled: saving }} style={[styles.primary, saving ? styles.disabled : null]}>
              <Text style={styles.primaryText}>{saving ? 'Saving…' : goal ? 'Save changes' : 'Create goal'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
