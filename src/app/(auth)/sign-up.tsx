import SignUpScreen from '@/components/auth/SignUpScreen';
import { useSignUpScreen } from '@/hooks/auth/useSignUpScreen';

export default function SignUpRoute() {
  const screen = useSignUpScreen();
  return <SignUpScreen {...screen} />;
}
