import { StyleSheet } from 'react-native';

import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';

export const styles = StyleSheet.create({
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
