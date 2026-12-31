import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthField } from '@/components/AuthField';
import { AuthScaffold } from '@/components/AuthScaffold';
import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';
import { updatePassword, validatePassword } from '@/services/authService';
import { store } from '@/store';
import { setPasswordRecovery } from '@/store/authSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

export default function ResetPasswordScreen() {
  const dispatch = useAppDispatch();
  const { session, isPasswordRecovery } = useAppSelector((state) => state.auth);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (submitting || store.getState().auth.session !== session) return;
    if (!session || !isPasswordRecovery) {
      setFormError('Open your password reset link or request a new one.');
      return;
    }
    const nextPasswordError = validatePassword(password, true);
    const nextConfirmError =
      confirmPassword !== password ? 'Passwords do not match.' : null;
    setPasswordError(nextPasswordError);
    setConfirmError(nextConfirmError);
    setFormError(null);
    if (nextPasswordError || nextConfirmError) return;

    setSubmitting(true);
    const result = await updatePassword(session, password);
    if (store.getState().auth.session !== session) return;
    setSubmitting(false);

    if (result.error) {
      setFormError(result.error);
      return;
    }

    dispatch(setPasswordRecovery(false));
    router.replace('/');
  };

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

const styles = StyleSheet.create({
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
  buttonDisabled: {
    opacity: 0.65,
  },
});

