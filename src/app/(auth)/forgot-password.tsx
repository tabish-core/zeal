import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthField } from '@/components/AuthField';
import { AuthScaffold } from '@/components/AuthScaffold';
import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';
import { sendPasswordResetEmail, validateEmail } from '@/services/authService';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (submitting) return;
    const nextEmailError = validateEmail(email);
    setEmailError(nextEmailError);
    setFormError(null);
    if (nextEmailError) return;

    setSubmitting(true);
    const result = await sendPasswordResetEmail(email);
    setSubmitting(false);

    if (result.error) {
      setFormError(result.error);
      return;
    }
    setSubmitted(true);
  };

  return (
    <AuthScaffold
      title="Reset password"
      subtitle="Enter your email address and we will send password reset instructions if an account exists."
      showBack
    >
      {submitted ? (
        <View style={styles.successBanner} accessibilityRole="alert">
          <Text style={styles.successText}>
            If an account exists for that email address, a password reset link has been sent.
          </Text>
        </View>
      ) : (
        <>
          <AuthField
            label="Email address"
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              setEmailError(null);
              setFormError(null);
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            placeholder="you@example.com"
            error={emailError}
            editable={!submitting}
          />

          {formError ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Text style={styles.errorText}>{formError}</Text>
            </View>
          ) : null}

          <Pressable
            onPress={() => void handleSubmit()}
            disabled={submitting}
            accessibilityRole="button"
            accessibilityLabel="Send reset link"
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
              <Text style={styles.primaryButtonText}>Send reset link</Text>
            )}
          </Pressable>
        </>
      )}

      <Pressable
        onPress={() => router.replace('/(auth)/sign-in')}
        accessibilityRole="button"
        accessibilityLabel="Back to sign in"
        style={styles.secondaryButton}
      >
        <Text style={styles.secondaryButtonText}>Back to sign in</Text>
      </Pressable>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  successBanner: {
    backgroundColor: palette.successSubtle,
    borderWidth: borderWidth.default,
    borderColor: palette.success,
    borderRadius: radii.input,
    padding: spacing.md,
  },
  successText: {
    ...typography.caption,
    color: palette.success,
  },
  errorBanner: {
    backgroundColor: palette.dangerSubtle,
    borderWidth: borderWidth.default,
    borderColor: palette.danger,
    borderRadius: radii.input,
    padding: spacing.md,
  },
  errorText: {
    ...typography.caption,
    color: palette.danger,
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
  secondaryButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: palette.textPrimary,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
});

