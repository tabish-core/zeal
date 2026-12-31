import { useState } from 'react';

import { sendPasswordResetEmail, validateEmail } from '@/services/auth/authService';

export function useForgotPasswordScreen() {

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (submitting) return;
    const nextEmailError = validateEmail(email);
    setEmailError(nextEmailError);
    setFormError(null);
    if (nextEmailError) return;

    setSubmitting(true);
    const result = await sendPasswordResetEmail(email);
    setSubmitting(false);

    if (result.error) {
      setFormError(result.error);
      return;
    }
    setSubmitted(true);
  };
  return { email, setEmail, emailError, setEmailError, formError, setFormError, submitted, submitting, handleSubmit };
}
