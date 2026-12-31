import { useState } from 'react';

import { signInWithEmail, validateEmail, validatePassword } from '@/services/auth/authService';

export function useSignInScreen() {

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
  return { email, setEmail, password, setPassword, emailError, setEmailError, passwordError, setPasswordError, formError, setFormError, needsVerification, submitting, handleSubmit };
}
