import { router } from 'expo-router';
import { useState } from 'react';

import { completeOnboardingProfile } from '@/services/auth/authService';
import { isFinancialSessionCurrent } from '@/services/auth/sessionService';
import { selectFinancialSession, setOnboardingComplete } from '@/store/authSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

export function useOnboardingScreen() {

  const dispatch = useAppDispatch();
  const session = useAppSelector(selectFinancialSession);
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleContinue = async () => {
    if (submitting || !isFinancialSessionCurrent(session)) return;
    const trimmed = displayName.trim();
    if (!trimmed) {
      setError('Enter your display name to continue.');
      return;
    }

    setSubmitting(true);
    setError(null);
    const result = await completeOnboardingProfile(session.userId, trimmed);
    if (!isFinancialSessionCurrent(session)) return;
    setSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    dispatch(setOnboardingComplete({ displayName: trimmed }));
    router.replace('/budget');
  };
  return { displayName, setDisplayName, error, setError, submitting, handleContinue };
}
