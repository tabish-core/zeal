import ResetPasswordScreen from '@/components/auth/ResetPasswordScreen';
import { useResetPasswordScreen } from '@/hooks/auth/useResetPasswordScreen';

export default function ResetPasswordRoute() {
  const screen = useResetPasswordScreen();
  return <ResetPasswordScreen {...screen} />;
}
