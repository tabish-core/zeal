import { StyleSheet } from 'react-native';

import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';

export const styles = StyleSheet.create({
  filters: { gap: spacing.md },
  monthRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  smallButton: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radii.button, borderWidth: borderWidth.default, borderColor: palette.border, backgroundColor: palette.surface },
  smallButtonText: { ...typography.caption, color: palette.textPrimary },
  search: { backgroundColor: palette.surfaceSubtle, borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.input, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minHeight: touchTarget.ios, color: palette.textPrimary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.button, borderWidth: borderWidth.default, borderColor: palette.border, backgroundColor: palette.surfaceSubtle },
  chipSelected: { borderColor: palette.primary, backgroundColor: palette.surface },
  chipText: { ...typography.label, color: palette.textPrimary, textTransform: 'capitalize' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: borderWidth.default, borderBottomColor: palette.border },
  rowMain: { flex: 1, gap: 2 },
  rowTitle: { ...typography.body, fontWeight: '600', color: palette.textPrimary },
  rowMeta: { ...typography.caption, color: palette.textSecondary },
  rowAmount: { ...typography.sectionTitle },
  primaryButton: { backgroundColor: palette.primary, borderRadius: radii.button, minHeight: touchTarget.android, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
  primaryButtonText: { ...typography.body, fontWeight: '600', color: palette.surface },
  loadMore: { alignItems: 'center', paddingVertical: spacing.md },
  loadMoreText: { ...typography.label, color: palette.primary },
  endText: { ...typography.caption, color: palette.textSecondary, textAlign: 'center', paddingVertical: spacing.md },
  fab: { backgroundColor: palette.primary, borderRadius: radii.button, minHeight: touchTarget.android, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg, marginTop: spacing.md },
  fabText: { ...typography.body, fontWeight: '600', color: palette.surface },
  skeletonList: { backgroundColor: palette.surface, borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.card, padding: spacing.lg, gap: spacing.lg },
  skeletonRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  skeletonLine: { height: 16, flex: 1, maxWidth: '55%', borderRadius: radii.tag, backgroundColor: palette.surfaceSubtle },
  listContent: { paddingBottom: spacing.lg },
  fixedWidth: { width: 72 },
});
