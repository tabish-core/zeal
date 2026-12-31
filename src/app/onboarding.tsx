import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthField } from '@/components/AuthField';
import { AuthScaffold } from '@/components/AuthScaffold';
import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';
import { completeOnboardingProfile } from '@/services/authService';
import { isFinancialSessionCurrent } from '@/services/session';
import { selectFinancialSession, setOnboardingComplete } from '@/store/authSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

const BUCKETS = [
  { name: 'Needs (50%)', detail: 'Essentials, bills and groceries' },
  { name: 'Wants (20%)', detail: 'Dining, leisure and extras' },
  { name: 'Savings (20%)', detail: 'Emergency fund and goals' },
  { name: 'Debt (10%)', detail: 'Repayments above minimums' },
] as const;

export default function OnboardingScreen() {
  const dispatch = useAppDispatch();
  const session = useAppSelector(selectFinancialSession);
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleContinue = async () => {
    if (submitting || !isFinancialSessionCurrent(session)) return;
    const trimmed = displayName.trim();
    if (!trimmed) {
      setError('Enter your display name to continue.');
      return;
    }

    setSubmitting(true);
    setError(null);
    const result = await completeOnboardingProfile(session.userId, trimmed);
    if (!isFinancialSessionCurrent(session)) return;
    setSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    dispatch(setOnboardingComplete({ displayName: trimmed }));
    router.replace('/budget');
  };

  return (
    <AuthScaffold
      title="Set up your budget"
      subtitle="Tell us what to call you. Your initial currency is set to GBP (£)."
    >
      <AuthField
        label="Display name"
        value={displayName}
        onChangeText={(text) => {
          setDisplayName(text);
          setError(null);
        }}
        placeholder="e.g. Alex"
        autoCapitalize="words"
        error={error}
        editable={!submitting}
      />

      <View style={styles.currencyRow}>
        <Text style={styles.currencyLabel}>Currency</Text>
        <Text style={styles.currencyValue}>GBP (£)</Text>
      </View>

      <View style={styles.buckets}>
        <Text style={styles.bucketsTitle}>ZEAL uses four simple buckets</Text>
        {BUCKETS.map((bucket) => (
          <View key={bucket.name} style={styles.bucketRow}>
            <Text style={styles.bucketName}>{bucket.name}</Text>
            <Text style={styles.bucketDetail}>{bucket.detail}</Text>
          </View>
        ))}
        <Text style={styles.bucketsNote}>
          You can customise these percentages anytime inside Budget.
        </Text>
      </View>

      <Pressable
        onPress={() => void handleContinue()}
        disabled={submitting}
        accessibilityRole="button"
        accessibilityLabel="Continue to budget setup"
        accessibilityState={{ disabled: submitting, busy: submitting }}
        style={({ pressed }) => [
          styles.primaryButton,
          submitting ? styles.buttonDisabled : null,
          pressed && !submitting ? styles.primaryButtonPressed : null,
        ]}
      >
        {submitting ? (
          <ActivityIndicator color={palette.surface} />
        ) : (
          <Text style={styles.primaryButtonText}>Continue to Budget</Text>
        )}
      </Pressable>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  currencyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: palette.surfaceSubtle,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.input,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  currencyLabel: {
    ...typography.label,
    color: palette.textSecondary,
  },
  currencyValue: {
    ...typography.body,
    fontWeight: '600',
    color: palette.textPrimary,
  },
  buckets: {
    gap: spacing.xs,
    borderTopWidth: borderWidth.default,
    borderTopColor: palette.border,
    paddingTop: spacing.md,
  },
  bucketsTitle: {
    ...typography.label,
    color: palette.textPrimary,
    marginBottom: spacing.xs,
  },
  bucketRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  bucketName: {
    ...typography.caption,
    fontWeight: '600',
    color: palette.textPrimary,
  },
  bucketDetail: {
    ...typography.caption,
    color: palette.textSecondary,
  },
  bucketsNote: {
    ...typography.caption,
    color: palette.textSecondary,
    marginTop: spacing.xs,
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
  buttonDisabled: {
    opacity: 0.65,
  },
});

