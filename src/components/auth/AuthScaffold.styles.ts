import { StyleSheet } from 'react-native';

import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    gap: spacing.xl,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  wordmark: {
    ...typography.sectionTitle,
    color: palette.primary,
    letterSpacing: 1.5,
  },
  backButton: {
    minHeight: touchTarget.ios,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  backText: {
    ...typography.label,
    color: palette.textSecondary,
  },
  header: {
    gap: spacing.xs,
  },
  title: {
    ...typography.screenTitle,
    color: palette.textPrimary,
  },
  subtitle: {
    ...typography.body,
    color: palette.textSecondary,
  },
  card: {
    backgroundColor: palette.surface,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.card,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  footer: {
    alignItems: 'center',
    gap: spacing.sm,
  },
});
