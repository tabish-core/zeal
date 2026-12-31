import { router } from 'expo-router';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { palette } from '@/constants/theme';
import type { useVerifyEmailScreen } from '@/hooks/auth/useVerifyEmailScreen';

import { AuthScaffold } from './AuthScaffold';
import { styles } from './VerifyEmailScreen.styles';

export default function VerifyEmailScreen({ targetEmail, statusMessage, errorMessage, sending, handleResend }: ReturnType<typeof useVerifyEmailScreen>) {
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
