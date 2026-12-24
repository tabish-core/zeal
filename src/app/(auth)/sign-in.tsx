import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthField } from '@/components/AuthField';
import { AuthScaffold } from '@/components/AuthScaffold';
import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';
import { signInWithEmail, validateEmail, validatePassword } from '@/services/authService';

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (submitting) return;
    const nextEmailError = validateEmail(email);
    const nextPasswordError = validatePassword(password);
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    setFormError(null);
    setNeedsVerification(false);
    if (nextEmailError || nextPasswordError) return;

    setSubmitting(true);
    const result = await signInWithEmail(email, password);
    setSubmitting(false);

    if (result.error) {
      setFormError(result.error);
      if (result.code === 'UNVERIFIED') {
        setNeedsVerification(true);
      }
      return;
    }
    // Auth state listener handles redirect to onboarding or main app.
  };

  return (
    <AuthScaffold
      title="Sign in"
      subtitle="Enter your email and password to access your budget."
      showBack
      footer={
        <Pressable
          onPress={() => router.replace('/(auth)/sign-up')}
          accessibilityRole="button"
          accessibilityLabel="Create a new account"
          style={styles.footerLink}
        >
          <Text style={styles.footerText}>
            New to ZEAL? <Text style={styles.linkText}>Create account</Text>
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
        autoComplete="password"
        placeholder="Enter your password"
        isPassword
        error={passwordError}
        editable={!submitting}
      />

      <Pressable
        onPress={() => router.push('/(auth)/forgot-password')}
        accessibilityRole="button"
        accessibilityLabel="Forgot password"
        style={styles.forgotLink}
      >
        <Text style={styles.linkText}>Forgot password?</Text>
      </Pressable>

      {formError ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorBannerText}>{formError}</Text>
          {needsVerification ? (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/(auth)/verify-email',
                  params: { email: email.trim().toLowerCase() },
                })
              }
              accessibilityRole="button"
              accessibilityLabel="Resend verification email"
              style={styles.verifyLink}
            >
              <Text style={styles.linkText}>Resend verification email</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <Pressable
        onPress={() => void handleSubmit()}
        disabled={submitting}
        accessibilityRole="button"
        accessibilityLabel="Sign in"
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
          <Text style={styles.primaryButtonText}>Sign in</Text>
        )}
      </Pressable>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  forgotLink: {
    alignSelf: 'flex-end',
    minHeight: touchTarget.ios,
    justifyContent: 'center',
  },
  linkText: {
    ...typography.label,
    color: palette.primary,
  },
  errorBanner: {
    backgroundColor: palette.dangerSubtle,
    borderWidth: borderWidth.default,
    borderColor: palette.danger,
    borderRadius: radii.input,
    padding: spacing.md,
    gap: spacing.xs,
  },
  errorBannerText: {
    ...typography.caption,
    color: palette.danger,
  },
  verifyLink: {
    minHeight: 32,
    justifyContent: 'center',
    alignSelf: 'flex-start',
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
});

