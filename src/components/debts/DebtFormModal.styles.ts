import { StyleSheet } from 'react-native';

import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';

export const styles = StyleSheet.create({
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
