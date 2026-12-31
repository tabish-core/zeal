import { Modal, Pressable, Text, View } from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from '@/constants/theme';

import { styles } from './ConfirmDialog.styles';

interface ConfirmDialogProps {
  readonly visible: boolean;
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
  readonly busy?: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

export function ConfirmDialog({ visible, title, message, confirmLabel, busy = false, onCancel, onConfirm }: ConfirmDialogProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={[styles.backdrop, { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles.panel}>
          <Text accessibilityRole="header" style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.actions}>
            <Pressable onPress={onCancel} accessibilityRole="button" accessibilityLabel="Cancel deletion" style={styles.cancel}>
              <Text style={styles.cancelText}>Keep it</Text>
            </Pressable>
            <Pressable onPress={onConfirm} disabled={busy} accessibilityRole="button" accessibilityLabel={confirmLabel} accessibilityState={{ disabled: busy }} style={styles.confirm}>
              <Text style={styles.confirmText}>{busy ? 'Deleting…' : confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
