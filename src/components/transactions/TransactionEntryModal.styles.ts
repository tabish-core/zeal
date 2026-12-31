import { StyleSheet } from 'react-native';

import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';

export const styles = StyleSheet.create({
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
