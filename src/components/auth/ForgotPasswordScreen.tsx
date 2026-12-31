import { router } from 'expo-router';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { palette } from '@/constants/theme';
import type { useForgotPasswordScreen } from '@/hooks/auth/useForgotPasswordScreen';

import { AuthField } from './AuthField';
import { AuthScaffold } from './AuthScaffold';
import { styles } from './ForgotPasswordScreen.styles';

export default function ForgotPasswordScreen({ email, setEmail, emailError, setEmailError, formError, setFormError, submitted, submitting, handleSubmit }: ReturnType<typeof useForgotPasswordScreen>) {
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
