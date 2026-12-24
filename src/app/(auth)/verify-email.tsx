import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthScaffold } from '@/components/AuthScaffold';
import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';
import { resendVerificationEmail } from '@/services/authService';

export default function VerifyEmailScreen() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  const targetEmail = typeof email === 'string' ? email : '';

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const handleResend = async () => {
    if (sending || !targetEmail) return;
    setSending(true);
    setStatusMessage(null);
    setErrorMessage(null);
    const result = await resendVerificationEmail(targetEmail);
    setSending(false);

    if (result.error) {
      setErrorMessage(result.error);
      return;
    }
    setStatusMessage('Verification email sent. Check your inbox and spam folder.');
  };

  return (
    <AuthScaffold
      title="Check your email"
      subtitle={
        targetEmail
          ? `We sent a verification link to ${targetEmail}. Open the link to verify your account before signing in.`
          : 'If your account requires verification, check your inbox for a confirmation link before signing in.'
      }
    >
      {statusMessage ? (
        <View style={styles.successBanner} accessibilityRole="alert">
          <Text style={styles.successText}>{statusMessage}</Text>
        </View>
      ) : null}

      {errorMessage ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      {targetEmail ? (
        <Pressable
          onPress={() => void handleResend()}
          disabled={sending}
          accessibilityRole="button"
          accessibilityLabel="Resend verification email"
          accessibilityState={{ disabled: sending, busy: sending }}
          style={({ pressed }) => [
            styles.secondaryButton,
            sending ? styles.buttonDisabled : null,
            pressed && !sending ? styles.secondaryButtonPressed : null,
          ]}
        >
          {sending ? (
            <ActivityIndicator color={palette.primary} />
          ) : (
            <Text style={styles.secondaryButtonText}>Resend verification email</Text>
          )}
        </Pressable>
      ) : null}

      <Pressable
        onPress={() => router.replace('/(auth)/sign-in')}
        accessibilityRole="button"
        accessibilityLabel="Go to sign in"
        style={({ pressed }) => [
          styles.primaryButton,
          pressed ? styles.primaryButtonPressed : null,
        ]}
      >
        <Text style={styles.primaryButtonText}>Back to sign in</Text>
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
  secondaryButtonPressed: {
    backgroundColor: palette.surfaceSubtle,
  },
  secondaryButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: palette.primary,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
});

