import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthScaffold } from '@/components/AuthScaffold';
import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';

export default function WelcomeScreen() {
  const configMissing = useAppSelector((state) => state.auth.configMissing);

  return (
    <AuthScaffold
      title="Calm, clear monthly budgeting"
      subtitle="Organise your take-home pay across Needs, Wants, Savings and Debt in GBP."
      footer={
        <Pressable
          onPress={() => router.push('/calculator')}
          accessibilityRole="button"
          accessibilityLabel="Open Budget Split Calculator without an account"
          style={styles.calcLink}
        >
          <Text style={styles.calcLinkText}>Try the Budget Calculator without an account</Text>
        </Pressable>
      }
    >
      {configMissing ? (
        <View style={styles.notice} accessibilityRole="alert">
          <Text style={styles.noticeText}>
            Supabase environment variables are not configured in this build. You can still use the
            standalone calculator below.
          </Text>
        </View>
      ) : null}

      <View style={styles.highlights}>
        <Text style={styles.highlightItem}>• Split income cleanly into four simple buckets</Text>
        <Text style={styles.highlightItem}>• Track planned amounts in exact integer pence</Text>
        <Text style={styles.highlightItem}>• Built for UK personal and household budgets</Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={() => router.push('/(auth)/sign-up')}
          accessibilityRole="button"
          accessibilityLabel="Create an account"
          style={({ pressed }) => [
            styles.primaryButton,
            pressed ? styles.primaryButtonPressed : null,
          ]}
        >
          <Text style={styles.primaryButtonText}>Create account</Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/(auth)/sign-in')}
          accessibilityRole="button"
          accessibilityLabel="Sign in to your account"
          style={({ pressed }) => [
            styles.secondaryButton,
            pressed ? styles.secondaryButtonPressed : null,
          ]}
        >
          <Text style={styles.secondaryButtonText}>Sign in</Text>
        </Pressable>
      </View>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  notice: {
    backgroundColor: palette.warningSubtle,
    borderWidth: borderWidth.default,
    borderColor: palette.warning,
    borderRadius: radii.input,
    padding: spacing.md,
  },
  noticeText: {
    ...typography.caption,
    color: palette.warning,
  },
  highlights: {
    gap: spacing.sm,
  },
  highlightItem: {
    ...typography.body,
    color: palette.textSecondary,
  },
  actions: {
    gap: spacing.md,
  },
  primaryButton: {
    backgroundColor: palette.primary,
    borderRadius: radii.button,
    minHeight: touchTarget.android,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  primaryButtonPressed: {
    backgroundColor: palette.primaryPressed,
  },
  primaryButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: palette.surface,
  },
  secondaryButton: {
    backgroundColor: palette.surface,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.button,
    minHeight: touchTarget.android,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  secondaryButtonPressed: {
    backgroundColor: palette.surfaceSubtle,
  },
  secondaryButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: palette.textPrimary,
  },
  calcLink: {
    minHeight: touchTarget.ios,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  calcLinkText: {
    ...typography.label,
    color: palette.primary,
    textAlign: 'center',
  },
});

