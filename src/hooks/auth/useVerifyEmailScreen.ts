import { useState } from 'react';

import { resendVerificationEmail } from '@/services/auth/authService';

export function useVerifyEmailScreen(email?: string) {
  const targetEmail = typeof email === 'string' ? email : '';

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const handleResend = async () => {
    if (sending || !targetEmail) return;
    setSending(true);
    setStatusMessage(null);
    setErrorMessage(null);
    const result = await resendVerificationEmail(targetEmail);
    setSending(false);

    if (result.error) {
      setErrorMessage(result.error);
      return;
    }
    setStatusMessage('Verification email sent. Check your inbox and spam folder.');
  };
  return { targetEmail, statusMessage, errorMessage, sending, handleResend };
}
