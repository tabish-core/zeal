import SignInScreen from '@/components/auth/SignInScreen';
import { useSignInScreen } from '@/hooks/auth/useSignInScreen';

export default function SignInRoute() {
  const screen = useSignInScreen();
  return <SignInScreen {...screen} />;
}
