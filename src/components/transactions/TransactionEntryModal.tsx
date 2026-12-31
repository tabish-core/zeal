import { Modal, Pressable, View } from 'react-native';

import { KeyboardController, KeyboardStickyView } from 'react-native-keyboard-controller';

import type { SubPot } from '@/types/budget.types';
import type { CreateTransactionInput, TransactionItem } from '@/services/transactions/transactionsService';

import { TransactionEntryForm } from './TransactionEntryForm';
import { styles } from './TransactionEntryModal.styles';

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
