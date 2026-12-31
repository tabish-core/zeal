import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { palette } from '@/constants/theme';
import type { useResetPasswordScreen } from '@/hooks/auth/useResetPasswordScreen';

import { AuthField } from './AuthField';
import { AuthScaffold } from './AuthScaffold';
import { styles } from './ResetPasswordScreen.styles';

export default function ResetPasswordScreen({ password, setPassword, confirmPassword, setConfirmPassword, passwordError, setPasswordError, confirmError, setConfirmError, formError, setFormError, submitting, handleSubmit }: ReturnType<typeof useResetPasswordScreen>) {
  return (
    <AuthScaffold
      title="Set new password"
      subtitle="Choose a new password with at least 8 characters."
    >
      <AuthField
        label="New password"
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

      <AuthField
        label="Confirm new password"
        value={confirmPassword}
        onChangeText={(text) => {
          setConfirmPassword(text);
          setConfirmError(null);
          setFormError(null);
        }}
        autoCapitalize="none"
        autoComplete="new-password"
        placeholder="Re-enter your new password"
        isPassword
        error={confirmError}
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
        accessibilityLabel="Save new password"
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
          <Text style={styles.primaryButtonText}>Save new password</Text>
        )}
      </Pressable>
    </AuthScaffold>
  );

}
