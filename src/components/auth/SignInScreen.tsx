import { router } from 'expo-router';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { palette } from '@/constants/theme';
import type { useSignInScreen } from '@/hooks/auth/useSignInScreen';

import { AuthField } from './AuthField';
import { AuthScaffold } from './AuthScaffold';
import { styles } from './SignInScreen.styles';

export default function SignInScreen({ email, setEmail, password, setPassword, emailError, setEmailError, passwordError, setPasswordError, formError, setFormError, needsVerification, submitting, handleSubmit }: ReturnType<typeof useSignInScreen>) {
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
