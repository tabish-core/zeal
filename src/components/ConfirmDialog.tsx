import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';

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

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', backgroundColor: '#14212B66', paddingHorizontal: spacing.lg },
  panel: { width: '100%', maxWidth: 440, alignSelf: 'center', backgroundColor: palette.surface, borderRadius: radii.sheet, padding: spacing.xl, gap: spacing.md },
  title: { ...typography.sectionTitle, color: palette.textPrimary },
  message: { ...typography.body, color: palette.textSecondary },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, flexWrap: 'wrap' },
  cancel: { minHeight: touchTarget.ios, justifyContent: 'center', paddingHorizontal: spacing.lg, borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.button },
  cancelText: { ...typography.label, color: palette.textPrimary },
  confirm: { minHeight: touchTarget.ios, justifyContent: 'center', paddingHorizontal: spacing.lg, backgroundColor: palette.danger, borderRadius: radii.button },
  confirmText: { ...typography.label, color: palette.surface },
});
