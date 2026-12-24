import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthField } from '@/components/AuthField';
import { AuthScaffold } from '@/components/AuthScaffold';
import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';
import { signUpWithEmail, validateEmail, validatePassword } from '@/services/authService';

export default function SignUpScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (submitting) return;
    const nextEmailError = validateEmail(email);
    const nextPasswordError = validatePassword(password, true);
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    setFormError(null);
    if (nextEmailError || nextPasswordError) return;

    setSubmitting(true);
    const result = await signUpWithEmail(email, password);
    setSubmitting(false);

    if (result.error) {
      setFormError(result.error);
      return;
    }

    router.replace({
      pathname: '/(auth)/verify-email',
      params: { email: email.trim().toLowerCase() },
    });
  };

  return (
    <AuthScaffold
      title="Create account"
      subtitle="Use your email address and a password with at least 8 characters."
      showBack
      footer={
        <Pressable
          onPress={() => router.replace('/(auth)/sign-in')}
          accessibilityRole="button"
          accessibilityLabel="Sign in instead"
          style={styles.footerLink}
        >
          <Text style={styles.footerText}>
            Already have an account? <Text style={styles.linkText}>Sign in</Text>
          </Text>
        </Pressable>
      }
    >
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

      <AuthField
        label="Password"
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          setPasswordError(null);
          setFormError(null);
        }}
        autoCapitalize="none"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        isPassword
        error={passwordError}
        editable={!submitting}
      />

      {formError ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorBannerText}>{formError}</Text>
        </View>
      ) : null}

      <Pressable
        onPress={() => void handleSubmit()}
        disabled={submitting}
        accessibilityRole="button"
        accessibilityLabel="Create account"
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
          <Text style={styles.primaryButtonText}>Create account</Text>
        )}
      </Pressable>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  errorBanner: {
    backgroundColor: palette.dangerSubtle,
    borderWidth: borderWidth.default,
    borderColor: palette.danger,
    borderRadius: radii.input,
    padding: spacing.md,
  },
  errorBannerText: {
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
  buttonDisabled: {
    opacity: 0.65,
  },
  primaryButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: palette.surface,
  },
  footerLink: {
    minHeight: touchTarget.ios,
    justifyContent: 'center',
  },
  footerText: {
    ...typography.label,
    color: palette.textSecondary,
  },
  linkText: {
    ...typography.label,
    color: palette.primary,
  },
});

