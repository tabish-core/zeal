import { router } from 'expo-router';
import { useState } from 'react';

import { updatePassword, validatePassword } from '@/services/auth/authService';
import { store } from '@/store';
import { setPasswordRecovery } from '@/store/authSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

export function useResetPasswordScreen() {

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
  return { password, setPassword, confirmPassword, setConfirmPassword, passwordError, setPasswordError, confirmError, setConfirmError, formError, setFormError, submitting, handleSubmit };
}
