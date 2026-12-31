import { router } from 'expo-router';
import { useState } from 'react';

import { signUpWithEmail, validateEmail, validatePassword } from '@/services/auth/authService';

export function useSignUpScreen() {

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
  return { email, setEmail, password, setPassword, emailError, setEmailError, passwordError, setPasswordError, formError, setFormError, submitting, handleSubmit };
}
