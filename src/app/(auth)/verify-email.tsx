import { useLocalSearchParams } from 'expo-router';

import VerifyEmailScreen from '@/components/auth/VerifyEmailScreen';
import { useVerifyEmailScreen } from '@/hooks/auth/useVerifyEmailScreen';

export default function VerifyEmailRoute() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  const screen = useVerifyEmailScreen(email);
  return <VerifyEmailScreen {...screen} />;
}
