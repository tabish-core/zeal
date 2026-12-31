import ForgotPasswordScreen from '@/components/auth/ForgotPasswordScreen';
import { useForgotPasswordScreen } from '@/hooks/auth/useForgotPasswordScreen';

export default function ForgotPasswordRoute() {
  const screen = useForgotPasswordScreen();
  return <ForgotPasswordScreen {...screen} />;
}
