import { router } from 'expo-router';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { palette } from '@/constants/theme';
import type { useSignUpScreen } from '@/hooks/auth/useSignUpScreen';

import { AuthField } from './AuthField';
import { AuthScaffold } from './AuthScaffold';
import { styles } from './SignUpScreen.styles';

export default function SignUpScreen({ email, setEmail, password, setPassword, emailError, setEmailError, passwordError, setPasswordError, formError, setFormError, submitting, handleSubmit }: ReturnType<typeof useSignUpScreen>) {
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
