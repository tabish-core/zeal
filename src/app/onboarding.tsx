import OnboardingScreen from '@/components/auth/OnboardingScreen';
import { useOnboardingScreen } from '@/hooks/auth/useOnboardingScreen';

export default function OnboardingRoute() {
  const screen = useOnboardingScreen();
  return <OnboardingScreen {...screen} />;
}
