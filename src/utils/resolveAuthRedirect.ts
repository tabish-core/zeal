import type { AuthStatus } from '@/store/authSlice';

export function resolveAuthRedirect(
  status: AuthStatus,
  onboardingComplete: boolean,
  isPasswordRecovery: boolean,
  firstSegment: string | undefined,
  secondSegment: string | undefined,
): '/sign-in' | '/onboarding' | '/' | null {
  if (status === 'loading') return null;

  const inAuth = firstSegment === '(auth)';
  if (status === 'unauthenticated') {
    const inWelcome = firstSegment === 'welcome';
    const inCalculator = firstSegment === 'calculator';
    return inAuth || inWelcome || inCalculator ? null : '/sign-in';
  }

  if (isPasswordRecovery) return null;

  const inOnboarding = firstSegment === 'onboarding';
  if (!onboardingComplete) {
    return inOnboarding ? null : '/onboarding';
  }

  if (inOnboarding || (inAuth && secondSegment !== 'reset-password')) {
    return '/';
  }

  return null;
}
